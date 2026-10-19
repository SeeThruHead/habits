import { Duration, Effect, Option, Schema } from "effect"
import type { Update } from "foldkit"
import * as Command from "foldkit/command"
import { defineMessageUnion } from "foldkit/message"
import { HabitId } from "../../../kernel/Ids.ts"

export const holdMillis = 450

const Press = Schema.Struct({ id: HabitId, startedAt: Schema.Finite, fired: Schema.Boolean })

export const Model = Schema.Struct({ press: Schema.Option(Press) })
export type Model = typeof Model.Type

export const initial: Model = { press: Option.none() }

export const Message = defineMessageUnion({
  PressedRow: { id: HabitId, at: Schema.Finite },
  HeldRow: { id: HabitId, startedAt: Schema.Finite },
  ReleasedRow: { id: HabitId },
  LeftRow: { id: HabitId },
  KeyedRow: { id: HabitId, key: Schema.String },
  PressedAddHabit: {}
})
export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  Logged: { id: HabitId },
  Undone: { id: HabitId },
  AddHabit: {}
})
export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

const WaitForHold = Command.define("WaitForHold", {
  args: { id: HabitId, startedAt: Schema.Finite },
  messages: [Message.HeldRow],
  execute: ({ id, startedAt }) =>
    Effect.sleep(Duration.millis(holdMillis)).pipe(Effect.as(Message.HeldRow({ id, startedAt })))
})

const pressing = (model: Model, id: HabitId) => Option.filter(model.press, (press) => press.id === id)

const released: Model = { press: Option.none() }

const isLiveHold = (model: Model, id: HabitId, startedAt: number): boolean =>
  Option.exists(pressing(model, id), (press) => press.startedAt === startedAt && !press.fired)

const held = (model: Model, id: HabitId, startedAt: number): Return =>
  isLiveHold(model, id, startedAt)
    ? { model: { press: Option.some({ id, startedAt, fired: true }) }, outMessage: OutMessage.Undone({ id }) }
    : { model }

const release = (model: Model, id: HabitId): Return =>
  Option.exists(pressing(model, id), (press) => !press.fired)
    ? { model: released, outMessage: OutMessage.Logged({ id }) }
    : { model: released }

const keyed = (model: Model, id: HabitId, key: string): Return => {
  if (key === "Enter" || key === " ") return { model, outMessage: OutMessage.Logged({ id }) }
  if (key === "Backspace" || key === "Delete") return { model, outMessage: OutMessage.Undone({ id }) }

  return { model }
}

export const update = (model: Model, message: Message): Return =>
  Message.match<Return>(message, {
    PressedRow: ({ id, at }) => ({
      model: { press: Option.some({ id, startedAt: at, fired: false }) },
      commands: [WaitForHold({ id, startedAt: at })]
    }),
    HeldRow: ({ id, startedAt }) => held(model, id, startedAt),
    ReleasedRow: ({ id }) => release(model, id),
    LeftRow: () => ({ model: released }),
    KeyedRow: ({ id, key }) => keyed(model, id, key),
    PressedAddHabit: () => ({ model, outMessage: OutMessage.AddHabit() })
  })

export const isHolding = (model: Model, id: HabitId): boolean =>
  Option.exists(pressing(model, id), (press) => !press.fired)
