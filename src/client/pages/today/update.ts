import { Duration, Effect, Option, Schema } from "effect"
import type { Update } from "foldkit"
import * as Command from "foldkit/command"
import { defineMessageUnion } from "foldkit/message"
import { HabitId } from "../../../kernel/Ids.ts"

export const holdMillis = 450

const Press = Schema.Struct({ id: HabitId, startedAt: Schema.Finite, fired: Schema.Boolean, avoid: Schema.Boolean })

export const Model = Schema.Struct({ press: Schema.Option(Press) })
export type Model = typeof Model.Type

export const initial: Model = { press: Option.none() }

export const Message = defineMessageUnion({
  PressedRow: { id: HabitId, at: Schema.Finite, avoid: Schema.Boolean },
  HeldRow: { id: HabitId, startedAt: Schema.Finite },
  ReleasedRow: { id: HabitId },
  LeftRow: { id: HabitId },
  KeyedRow: { id: HabitId, key: Schema.String, avoid: Schema.Boolean },
  PressedAddHabit: {}
})
export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  Logged: { id: HabitId },
  Undone: { id: HabitId },
  Slipped: { id: HabitId },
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

const isAvoided = (model: Model, id: HabitId): boolean => Option.exists(pressing(model, id), (press) => press.avoid)

const holdOutcome = (avoid: boolean, id: HabitId): OutMessage =>
  avoid ? OutMessage.Slipped({ id }) : OutMessage.Undone({ id })

const held = (model: Model, id: HabitId, startedAt: number): Return => {
  if (!isLiveHold(model, id, startedAt)) return { model }
  const avoid = isAvoided(model, id)

  return { model: { press: Option.some({ id, startedAt, fired: true, avoid }) }, outMessage: holdOutcome(avoid, id) }
}

const isTap = (model: Model, id: HabitId): boolean =>
  Option.exists(pressing(model, id), (press) => !press.fired && !press.avoid)

const release = (model: Model, id: HabitId): Return =>
  isTap(model, id) ? { model: released, outMessage: OutMessage.Logged({ id }) } : { model: released }

const keyed = (model: Model, id: HabitId, key: string, avoid: boolean): Return => {
  if (key === "Enter" || key === " ")
    return { model, outMessage: avoid ? OutMessage.Slipped({ id }) : OutMessage.Logged({ id }) }
  if (key === "Backspace" || key === "Delete") return { model, outMessage: OutMessage.Undone({ id }) }

  return { model }
}

export const update = (model: Model, message: Message): Return =>
  Message.match<Return>(message, {
    PressedRow: ({ id, at, avoid }) => ({
      model: { press: Option.some({ id, startedAt: at, fired: false, avoid }) },
      commands: [WaitForHold({ id, startedAt: at })]
    }),
    HeldRow: ({ id, startedAt }) => held(model, id, startedAt),
    ReleasedRow: ({ id }) => release(model, id),
    LeftRow: () => ({ model: released }),
    KeyedRow: ({ id, key, avoid }) => keyed(model, id, key, avoid),
    PressedAddHabit: () => ({ model, outMessage: OutMessage.AddHabit() })
  })

export const isHolding = (model: Model, id: HabitId): boolean =>
  Option.exists(pressing(model, id), (press) => !press.fired)
