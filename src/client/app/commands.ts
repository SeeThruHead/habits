import { Effect, Schema } from "effect"
import * as Command from "foldkit/command"
import { CategoryFields, HabitConfig } from "../../domains/catalogue/model.ts"
import { Board } from "../../domains/dashboards/model.ts"
import { ApiTokenName, PreferencesPatch } from "../../domains/identity/model.ts"
import { Day } from "../../kernel/Day.ts"
import { ApiTokenId, HabitId } from "../../kernel/Ids.ts"
import { ApiClient, AuthClient } from "../api/ApiClient.ts"
import * as Auth from "../pages/auth/update.ts"
import { Message } from "./messages.ts"

const reason = (error: unknown): string => {
  if (Schema.is(Schema.TaggedStruct("RpcClientError", {}))(error))
    return "The server can't be reached. Your last change may not be saved."
  if (Schema.is(Schema.Struct({ message: Schema.String }))(error) && error.message !== "") return error.message

  return "Something went wrong. Try again."
}

const failed = (error: unknown) => Effect.succeed(Message.Failed({ error: reason(error) }))

const traced = (name: string) => Effect.withSpan(name, { root: true })

const isUnauthenticated = Schema.is(Schema.TaggedStruct("Unauthenticated", {}))

export const LoadAll = Command.define("LoadAll", {
  messages: [Message.Loaded, Message.SignedOut, Message.Failed],
  execute: Effect.gen(function* () {
    const api = yield* ApiClient
    const [profile, catalogue, counts, boards] = yield* Effect.all(
      [api.GetProfile({ withTokens: true }), api.ListHabits({}), api.GetCounts({}), api.ListBoards({})],
      { concurrency: "unbounded" }
    )

    return Message.Loaded({ data: { profile, catalogue, counts, boards } })
  })
    .pipe(
      Effect.catch((error): Effect.Effect<typeof Message.SignedOut.Type | typeof Message.Failed.Type> =>
        isUnauthenticated(error) ? Effect.succeed(Message.SignedOut()) : failed(error)
      )
    )
    .pipe(traced("LoadAll"))
})

export const Authenticate = Command.define("Authenticate", {
  args: { mode: Auth.Mode, username: Schema.String, password: Schema.String, displayName: Schema.String },
  messages: [Message.GotAuth, Message.Authenticated],
  execute: (input) =>
    Effect.gen(function* () {
      const auth = yield* AuthClient
      yield* input.mode === "signup" ? auth.signUp(input) : auth.logIn(input)

      return Message.Authenticated()
    })
      .pipe(Effect.catch((error) => Effect.succeed(Message.GotAuth({ message: Auth.Message.Failed({ error }) }))))
      .pipe(traced("Authenticate"))
})

export const LogOut = Command.define("LogOut", {
  messages: [Message.SignedOut],
  execute: Effect.flatMap(AuthClient, (auth) => auth.logOut)
    .pipe(Effect.as(Message.SignedOut()))
    .pipe(traced("LogOut"))
})

export const Tap = Command.define("Tap", {
  args: { habitId: HabitId, forDay: Day, undo: Schema.Boolean },
  messages: [Message.Tapped, Message.Stale, Message.Failed],
  execute: ({ habitId, forDay, undo }) =>
    Effect.gen(function* () {
      const api = yield* ApiClient
      yield* undo ? api.UndoLast({ habitId, forDay }) : api.LogHabit({ habitId, forDay })

      return Message.Tapped({ habitId })
    })
      .pipe(
        Effect.catchTags({
          DayFull: () => Effect.succeed(Message.Stale()),
          NothingToUndo: () => Effect.succeed(Message.Stale())
        }),
        Effect.catch(failed)
      )
      .pipe(traced("Tap"))
})

export const SaveHabit = Command.define("SaveHabit", {
  args: { habitId: Schema.NullOr(HabitId), config: HabitConfig },
  messages: [Message.HabitSaved, Message.Failed],
  execute: ({ habitId, config }) =>
    Effect.gen(function* () {
      const api = yield* ApiClient
      const habit = habitId === null ? yield* api.CreateHabit(config) : yield* api.UpdateHabit({ habitId, ...config })

      return Message.HabitSaved({ habit })
    })
      .pipe(Effect.catch(failed))
      .pipe(traced("SaveHabit"))
})

export const ArchiveHabit = Command.define("ArchiveHabit", {
  args: { habitId: HabitId },
  messages: [Message.HabitArchived, Message.Failed],
  execute: ({ habitId }) =>
    Effect.flatMap(ApiClient, (api) => api.ArchiveHabit({ habitId }))
      .pipe(Effect.as(Message.HabitArchived({ habitId })), Effect.catch(failed))
      .pipe(traced("ArchiveHabit"))
})

export const CreateCategory = Command.define("CreateCategory", {
  args: { fields: CategoryFields },
  messages: [Message.CategoryCreated, Message.Failed],
  execute: ({ fields }) =>
    Effect.flatMap(ApiClient, (api) => api.CreateCategory(fields))
      .pipe(
        Effect.map((category) => Message.CategoryCreated({ category })),
        Effect.catch(failed)
      )
      .pipe(traced("CreateCategory"))
})

export const SavePreferences = Command.define("SavePreferences", {
  args: { patch: PreferencesPatch },
  messages: [Message.PreferencesSaved, Message.Failed],
  execute: ({ patch }) =>
    Effect.flatMap(ApiClient, (api) => api.UpdatePreferences(patch))
      .pipe(
        Effect.map((preferences) => Message.PreferencesSaved({ preferences })),
        Effect.catch(failed)
      )
      .pipe(traced("SavePreferences"))
})

export const CreateToken = Command.define("CreateToken", {
  args: { name: ApiTokenName },
  messages: [Message.TokenCreated, Message.Failed],
  execute: ({ name }) =>
    Effect.flatMap(ApiClient, (api) => api.CreateApiToken({ name }))
      .pipe(
        Effect.map((created) => Message.TokenCreated(created)),
        Effect.catch(failed)
      )
      .pipe(traced("CreateToken"))
})

export const RevokeToken = Command.define("RevokeToken", {
  args: { tokenId: ApiTokenId },
  messages: [Message.TokenRevoked, Message.Failed],
  execute: ({ tokenId }) =>
    Effect.flatMap(ApiClient, (api) => api.RevokeApiToken({ tokenId }))
      .pipe(Effect.as(Message.TokenRevoked({ tokenId })), Effect.catch(failed))
      .pipe(traced("RevokeToken"))
})

export const SaveBoard = Command.define("SaveBoard", {
  args: { board: Board },
  messages: [Message.BoardSaved, Message.Failed],
  execute: ({ board }) =>
    Effect.flatMap(ApiClient, (api) => api.SaveBoard({ boardId: board.id, name: board.name, tiles: board.tiles }))
      .pipe(
        Effect.map((saved) => Message.BoardSaved({ board: saved })),
        Effect.catch(failed)
      )
      .pipe(traced("SaveBoard"))
})
