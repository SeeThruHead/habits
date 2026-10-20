import { DateTime, Duration, Effect, Option, Schema } from "effect"
import { OtlpExporter } from "effect/observability"
import * as Command from "foldkit/command"
import { CategoryFields } from "../../domains/catalogue/Category.ts"
import { HabitConfig, HabitPatch } from "../../domains/catalogue/Habit.ts"
import { Board } from "../../domains/dashboards/Board.ts"
import { ApiTokenName } from "../../domains/identity/ApiToken.ts"
import { PreferencesPatch } from "../../domains/identity/Preferences.ts"
import { Day } from "../../kernel/Day.ts"
import { ApiTokenId, EntryId, HabitId } from "../../kernel/Ids.ts"
import { newId } from "../../kernel/NewId.ts"
import { ApiClient, AuthClient } from "../api/ApiClient.ts"
import { AppVersion } from "../api/AppVersion.ts"
import { BrowserPush } from "../api/BrowserPush.ts"
import { LocalLog } from "../api/LocalLog.ts"
import { LocalStore } from "../api/LocalStore.ts"
import type { ProfileView } from "../../features/account/contract.ts"
import * as BoardSteps from "../../features/dashboards/steps.ts"
import * as HabitSteps from "../../features/habits/steps.ts"
import * as LogSteps from "../../features/log/steps.ts"
import { Actor } from "../../kernel/Actor.ts"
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

const isTransport = Schema.is(Schema.TaggedStruct("RpcClientError", {}))

const asUser = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.flatMap(LocalStore, (local) =>
    Effect.flatMap(local.user, (userId) => Effect.provideService(effect, Actor, Actor.of({ userId })))
  )

const stored = Effect.gen(function* () {
  const catalogue = yield* HabitSteps.listHabits({})
  const counts = yield* LogSteps.countsFor({})
  const boards = yield* BoardSteps.listBoards({})

  return { catalogue, counts, boards }
})

export const readStore = asUser(stored)

const opened = Effect.fnUntraced(function* (profile: ProfileView, online: boolean) {
  const local = yield* LocalStore
  yield* local.use(profile.profile.userId)
  const data = { profile, ...(yield* Effect.orDie(readStore)) }

  return online ? Message.Loaded({ data }) : Message.LoadedOffline({ data })
})

const fromPhone = Effect.fnUntraced(function* (error: unknown) {
  if (isUnauthenticated(error)) return Message.SignedOut()
  if (!isTransport(error)) return yield* failed(error)
  const local = yield* LocalLog
  const saved = yield* local.profile
  if (Option.isNone(saved)) return yield* failed(error)

  return yield* opened(saved.value, false)
})

export const LoadAll = Command.define("LoadAll", {
  messages: [Message.Loaded, Message.LoadedOffline, Message.SignedOut, Message.Failed],
  execute: Effect.gen(function* () {
    const api = yield* ApiClient
    const local = yield* LocalLog
    const profile = yield* api.GetProfile({ withTokens: true })
    yield* local.saveProfile(profile)

    return yield* opened(profile, true)
  }).pipe(Effect.catch(fromPhone))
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

const changed = Effect.map(readStore, (data) => Message.StoreChanged(data))

const press = Effect.fnUntraced(function* (habitId: HabitId, forDay: Day, undo: boolean) {
  const local = yield* LocalLog
  const stamp = { entryId: yield* newId(EntryId), occurredAt: yield* DateTime.now, deviceId: yield* local.deviceId }
  const input = { ...stamp, habitId, forDay }

  yield* undo
    ? asUser(LogSteps.undoLastTap(input)).pipe(Effect.ignore)
    : asUser(LogSteps.logTap(input)).pipe(Effect.ignore)
})

export const Tap = Command.define("Tap", {
  args: { habitId: HabitId, forDay: Day, undo: Schema.Boolean },
  messages: [Message.StoreChanged, Message.Failed],
  execute: ({ habitId, forDay, undo }) =>
    press(habitId, forDay, undo).pipe(Effect.andThen(changed), Effect.catch(failed))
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
    asUser(
      save._tag === "Create"
        ? HabitSteps.createHabit(save.config)
        : HabitSteps.updateHabit({ habitId: save.habitId, ...save.patch })
    ).pipe(
      Effect.map((habit) => Message.HabitSaved({ habit })),
      Effect.catch(failed)
    )
})

export const ArchiveHabit = Command.define("ArchiveHabit", {
  args: { habitId: HabitId },
  messages: [Message.HabitArchived, Message.Failed],
  execute: ({ habitId }) =>
    asUser(HabitSteps.archiveHabit({ habitId })).pipe(
      Effect.as(Message.HabitArchived({ habitId })),
      Effect.catch(failed)
    )
})

export const CreateCategory = Command.define("CreateCategory", {
  args: { fields: CategoryFields },
  messages: [Message.CategoryCreated, Message.Failed],
  execute: ({ fields }) =>
    asUser(HabitSteps.createCategory(fields)).pipe(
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
    asUser(BoardSteps.saveBoard({ boardId: board.id, name: board.name, tiles: board.tiles })).pipe(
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
