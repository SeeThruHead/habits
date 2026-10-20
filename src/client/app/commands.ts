import { Duration, Effect, Option, Schema } from "effect"
import { OtlpExporter } from "effect/observability"
import * as Command from "foldkit/command"
import { CategoryFields } from "../../domains/catalogue/Category.ts"
import { HabitConfig, HabitPatch } from "../../domains/catalogue/Habit.ts"
import { Board } from "../../domains/dashboards/Board.ts"
import { ApiTokenName } from "../../domains/identity/ApiToken.ts"
import { PreferencesPatch } from "../../domains/identity/Preferences.ts"
import { Day } from "../../kernel/Day.ts"
import { ApiTokenId, HabitId } from "../../kernel/Ids.ts"
import { ApiClient, AuthClient } from "../api/ApiClient.ts"
import { AppVersion } from "../api/AppVersion.ts"
import { BrowserPush } from "../api/BrowserPush.ts"
import type { PushState } from "../api/BrowserPush.ts"
import * as Auth from "../pages/auth/update.ts"
import * as Settings from "../pages/settings/update.ts"
import { Message } from "./messages.ts"

const reason = (error: unknown): string => {
  if (Schema.is(Schema.TaggedStruct("RpcClientError", {}))(error))
    return "The server can't be reached. Your last change may not be saved."
  if (Schema.is(Schema.Struct({ message: Schema.String }))(error) && error.message !== "") return error.message

  return "Something went wrong. Try again."
}

const failed = (error: unknown) => Effect.succeed(Message.Failed({ error: reason(error) }))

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
  }).pipe(
    Effect.catch((error): Effect.Effect<typeof Message.SignedOut.Type | typeof Message.Failed.Type> =>
      isUnauthenticated(error) ? Effect.succeed(Message.SignedOut()) : failed(error)
    )
  )
})

export const Authenticate = Command.define("Authenticate", {
  args: { mode: Auth.Mode, username: Schema.String, password: Schema.String, displayName: Schema.String },
  messages: [Message.GotAuth, Message.Authenticated],
  execute: (input) =>
    Effect.gen(function* () {
      const auth = yield* AuthClient
      yield* input.mode === "signup" ? auth.signUp(input) : auth.logIn(input)

      return Message.Authenticated()
    }).pipe(Effect.catch((error) => Effect.succeed(Message.GotAuth({ message: Auth.Message.Failed({ error }) }))))
})

export const LogOut = Command.define("LogOut", {
  messages: [Message.SignedOut],
  execute: Effect.flatMap(AuthClient, (auth) => auth.logOut).pipe(Effect.as(Message.SignedOut()))
})

export const Tap = Command.define("Tap", {
  args: { habitId: HabitId, forDay: Day, undo: Schema.Boolean },
  messages: [Message.Tapped, Message.Stale, Message.Failed],
  execute: ({ habitId, forDay, undo }) =>
    Effect.gen(function* () {
      const api = yield* ApiClient
      yield* undo ? api.UndoLast({ habitId, forDay }) : api.LogHabit({ habitId, forDay })

      return Message.Tapped({ habitId })
    }).pipe(
      Effect.catchTags({
        DayFull: () => Effect.succeed(Message.Stale()),
        NothingToUndo: () => Effect.succeed(Message.Stale())
      }),
      Effect.catch(failed)
    )
})

export const SaveHabit = Command.define("SaveHabit", {
  args: {
    save: Schema.Union([
      Schema.TaggedStruct("Create", { config: HabitConfig }),
      Schema.TaggedStruct("Update", { habitId: HabitId, patch: HabitPatch })
    ])
  },
  messages: [Message.HabitSaved, Message.Failed],
  execute: ({ save }) =>
    Effect.gen(function* () {
      const api = yield* ApiClient
      const habit =
        save._tag === "Create"
          ? yield* api.CreateHabit(save.config)
          : yield* api.UpdateHabit({ habitId: save.habitId, ...save.patch })

      return Message.HabitSaved({ habit })
    }).pipe(Effect.catch(failed))
})

export const ArchiveHabit = Command.define("ArchiveHabit", {
  args: { habitId: HabitId },
  messages: [Message.HabitArchived, Message.Failed],
  execute: ({ habitId }) =>
    Effect.flatMap(ApiClient, (api) => api.ArchiveHabit({ habitId })).pipe(
      Effect.as(Message.HabitArchived({ habitId })),
      Effect.catch(failed)
    )
})

export const CreateCategory = Command.define("CreateCategory", {
  args: { fields: CategoryFields },
  messages: [Message.CategoryCreated, Message.Failed],
  execute: ({ fields }) =>
    Effect.flatMap(ApiClient, (api) => api.CreateCategory(fields)).pipe(
      Effect.map((category) => Message.CategoryCreated({ category })),
      Effect.catch(failed)
    )
})

export const SavePreferences = Command.define("SavePreferences", {
  args: { patch: PreferencesPatch },
  messages: [Message.PreferencesSaved, Message.Failed],
  execute: ({ patch }) =>
    Effect.flatMap(ApiClient, (api) => api.UpdatePreferences(patch)).pipe(
      Effect.map((preferences) => Message.PreferencesSaved({ preferences })),
      Effect.catch(failed)
    )
})

export const CreateToken = Command.define("CreateToken", {
  args: { name: ApiTokenName },
  messages: [Message.TokenCreated, Message.Failed],
  execute: ({ name }) =>
    Effect.flatMap(ApiClient, (api) => api.CreateApiToken({ name })).pipe(
      Effect.map((created) => Message.TokenCreated(created)),
      Effect.catch(failed)
    )
})

export const RevokeToken = Command.define("RevokeToken", {
  args: { tokenId: ApiTokenId },
  messages: [Message.TokenRevoked, Message.Failed],
  execute: ({ tokenId }) =>
    Effect.flatMap(ApiClient, (api) => api.RevokeApiToken({ tokenId })).pipe(
      Effect.as(Message.TokenRevoked({ tokenId })),
      Effect.catch(failed)
    )
})

export const SaveBoard = Command.define("SaveBoard", {
  args: { board: Board },
  messages: [Message.BoardSaved, Message.Failed],
  execute: ({ board }) =>
    Effect.flatMap(ApiClient, (api) => api.SaveBoard({ boardId: board.id, name: board.name, tiles: board.tiles })).pipe(
      Effect.map((saved) => Message.BoardSaved({ board: saved })),
      Effect.catch(failed)
    )
})

export const FlushTelemetry = Command.define("FlushTelemetry", {
  messages: [Message.TelemetryFlushed],
  execute: Effect.flatMap(OtlpExporter.Flusher, (flusher) => flusher.flush).pipe(
    Effect.timeoutOption(Duration.seconds(2)),
    Effect.as(Message.TelemetryFlushed())
  )
})

const pushState = (state: PushState, note?: string) =>
  Message.GotSettings({ message: Settings.Message.GotPushState({ state, note: Option.fromNullishOr(note) }) })

const pushNote = (note: string) => Message.GotSettings({ message: Settings.Message.GotPushNote({ note }) })

const refusals: { readonly [state in PushState]: string } = {
  checking: "Try again in a moment.",
  unsupported: "This browser can't show notifications. On an iPhone, open habits from its Home Screen icon.",
  off: "Notifications weren't allowed.",
  blocked: "Notifications are blocked. Allow them for habits in your phone's Settings, then try again.",
  on: "Notifications are on for this device."
}

export const CheckPush = Command.define("CheckPush", {
  messages: [Message.GotSettings],
  execute: Effect.gen(function* () {
    const browser = yield* BrowserPush
    const api = yield* ApiClient
    const { state, subscription } = yield* browser.current
    const endpoint = Option.map(subscription, (found) => found.endpoint)
    const { key, known } = yield* api.GetPushKey(
      Option.match(endpoint, { onNone: () => ({}), onSome: (at) => ({ endpoint: at }) })
    )
    if (Option.isSome(subscription) && !known) yield* api.EnablePush(subscription.value)

    return Message.GotSettings({ message: Settings.Message.GotPushCheck({ state, key }) })
  }).pipe(Effect.catch((error) => Effect.succeed(pushState("unsupported", reason(error)))))
})

export const EnablePush = Command.define("EnablePush", {
  args: { key: Schema.String },
  messages: [Message.GotSettings],
  execute: ({ key }) =>
    Effect.gen(function* () {
      const browser = yield* BrowserPush
      const api = yield* ApiClient
      const enabled = yield* browser.enable(key)
      if (enabled._tag === "Refused") return pushState(enabled.state, refusals[enabled.state])

      yield* api.EnablePush(enabled.subscription)

      return pushState("on", "Notifications are on for this device. Send a test to check.")
    }).pipe(Effect.catch((error) => Effect.succeed(pushState("off", reason(error)))))
})

export const DisablePush = Command.define("DisablePush", {
  messages: [Message.GotSettings],
  execute: Effect.gen(function* () {
    const browser = yield* BrowserPush
    const api = yield* ApiClient
    const endpoint = yield* browser.disable
    if (Option.isSome(endpoint)) yield* api.DisablePush({ endpoint: endpoint.value })

    return pushState("off", "Notifications are off for this device.")
  }).pipe(Effect.catch((error) => Effect.succeed(pushState("off", reason(error)))))
})

export const SendTestPush = Command.define("SendTestPush", {
  messages: [Message.GotSettings],
  execute: Effect.flatMap(ApiClient, (api) => api.SendTestNotification({})).pipe(
    Effect.map(({ devices }) =>
      pushNote(`Sent to ${devices} ${devices === 1 ? "device" : "devices"}. It should arrive in a few seconds.`)
    ),
    Effect.catch((error) => Effect.succeed(pushNote(reason(error))))
  )
})

export const CheckVersion = Command.define("CheckVersion", {
  messages: [Message.VersionChecked],
  execute: Effect.flatMap(AppVersion, (version) => version.reloadIfStale).pipe(Effect.as(Message.VersionChecked()))
})
