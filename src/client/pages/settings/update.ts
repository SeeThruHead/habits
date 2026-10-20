import { Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import { ApiTokenName } from "../../../domains/identity/ApiToken.ts"
import {
  Look,
  MinuteOfDay,
  Mode,
  Palette,
  Percent,
  PreferencesPatch,
  ReminderSlot
} from "../../../domains/identity/Preferences.ts"
import type { Preferences } from "../../../domains/identity/Preferences.ts"
import { DayCutoffHour } from "../../../kernel/Day.ts"
import { PushState } from "../../api/BrowserPush.ts"
import { ApiTokenId } from "../../../kernel/Ids.ts"

export const Model = Schema.Struct({
  tokenName: Schema.String,
  secret: Schema.Option(Schema.String),
  error: Schema.Option(Schema.String),
  push: PushState,
  pushKey: Schema.NullOr(Schema.String),
  pushNote: Schema.Option(Schema.String)
})
export type Model = typeof Model.Type

export const initial: Model = {
  tokenName: "",
  secret: Option.none(),
  error: Option.none(),
  push: "checking",
  pushKey: null,
  pushNote: Option.none()
}

export const Message = defineMessageUnion({
  ChoseLook: { look: Look },
  ChosePalette: { palette: Palette },
  ChoseMode: { mode: Mode },
  SteppedCutoff: { by: Schema.Int },
  ToggledAway: {},
  SteppedAwayShare: { by: Schema.Int },
  ToggledReminder: { slot: ReminderSlot },
  SteppedReminder: { slot: ReminderSlot, by: Schema.Int },
  ChangedTokenName: { name: Schema.String },
  CreatedToken: {},
  RevokedToken: { id: ApiTokenId },
  DismissedSecret: {},
  ReceivedSecret: { secret: Schema.String },
  PressedLogOut: {},
  PressedEnablePush: {},
  PressedDisablePush: {},
  PressedTestPush: {},
  GotPushCheck: { state: PushState, key: Schema.String },
  GotPushState: { state: PushState, note: Schema.Option(Schema.String) },
  GotPushNote: { note: Schema.String }
})
export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  UpdatePreferences: { patch: PreferencesPatch },
  CreateToken: { name: ApiTokenName },
  RevokeToken: { id: ApiTokenId },
  LogOut: {},
  EnablePush: { key: Schema.String },
  DisablePush: {},
  SendTestPush: {}
})
export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

const patch = (model: Model, change: PreferencesPatch): Return => ({
  model,
  outMessage: OutMessage.UpdatePreferences({ patch: change })
})

const reminders = (
  preferences: Preferences,
  slot: ReminderSlot,
  change: (reminder: Preferences["reminders"][number]) => Preferences["reminders"][number]
) => preferences.reminders.map((reminder) => (reminder.slot === slot ? change(reminder) : reminder))

const decodeName = Schema.decodeUnknownOption(ApiTokenName)

const createdToken = (model: Model): Return =>
  Option.match(decodeName(model.tokenName.trim()), {
    onNone: () => ({ model: { ...model, error: Option.some("Name the token after the agent that will use it") } }),
    onSome: (name) => ({
      model: { ...model, tokenName: "", error: Option.none() },
      outMessage: OutMessage.CreateToken({ name })
    })
  })

const enablePush = (model: Model): Return =>
  model.pushKey === null
    ? { model: { ...model, pushNote: Option.some("Still checking this device. Try again in a moment.") } }
    : {
        model: { ...model, push: "checking", pushNote: Option.none() },
        outMessage: OutMessage.EnablePush({ key: model.pushKey })
      }

export const update = (model: Model, message: Message, preferences: Preferences): Return =>
  Message.match<Return>(message, {
    ChoseLook: ({ look }) => patch(model, { appearance: { ...preferences.appearance, look } }),
    ChosePalette: ({ palette }) => patch(model, { appearance: { ...preferences.appearance, palette } }),
    ChoseMode: ({ mode }) => patch(model, { appearance: { ...preferences.appearance, mode } }),
    SteppedCutoff: ({ by }) =>
      patch(model, { dayCutoffHour: DayCutoffHour.make(clamp(preferences.dayCutoffHour + by, 0, 6)) }),
    ToggledAway: () => patch(model, { away: !preferences.away }),
    SteppedAwayShare: ({ by }) => patch(model, { awayShare: Percent.make(clamp(preferences.awayShare + by, 0, 100)) }),
    ToggledReminder: ({ slot }) =>
      patch(model, { reminders: reminders(preferences, slot, (reminder) => ({ ...reminder, on: !reminder.on })) }),
    SteppedReminder: ({ slot, by }) =>
      patch(model, {
        reminders: reminders(preferences, slot, (reminder) => ({
          ...reminder,
          minute: MinuteOfDay.make(clamp(reminder.minute + by, 300, 1380))
        }))
      }),
    ChangedTokenName: ({ name }) => ({ model: { ...model, tokenName: name, error: Option.none() } }),
    CreatedToken: () => createdToken(model),
    RevokedToken: ({ id }) => ({ model, outMessage: OutMessage.RevokeToken({ id }) }),
    DismissedSecret: () => ({ model: { ...model, secret: Option.none() } }),
    ReceivedSecret: ({ secret }) => ({ model: { ...model, secret: Option.some(secret) } }),
    PressedLogOut: () => ({ model, outMessage: OutMessage.LogOut() }),
    PressedEnablePush: () => enablePush(model),
    PressedDisablePush: () => ({
      model: { ...model, push: "checking", pushNote: Option.none() },
      outMessage: OutMessage.DisablePush()
    }),
    PressedTestPush: () => ({
      model: { ...model, pushNote: Option.some("Sending…") },
      outMessage: OutMessage.SendTestPush()
    }),
    GotPushCheck: ({ state, key }) => ({ model: { ...model, push: state, pushKey: key } }),
    GotPushState: ({ state, note }) => ({ model: { ...model, push: state, pushNote: note } }),
    GotPushNote: ({ note }) => ({ model: { ...model, pushNote: Option.some(note) } })
  })
