import { Duration, Effect, Option, Schema } from "effect"
import type { Update } from "foldkit"
import * as Command from "foldkit/command"
import { defineMessageUnion } from "foldkit/message"
import { HabitId } from "../../../kernel/Ids.ts"

export const holdMillis = 450

const Outcome = Schema.Literals(["pending", "held", "cancelled"])

const Press = Schema.Struct({
  id: HabitId,
  startedAt: Schema.Finite,
  x: Schema.Finite,
  y: Schema.Finite,
  avoid: Schema.Boolean,
  outcome: Outcome
})
type Press = typeof Press.Type

export const Model = Schema.Struct({ press: Schema.Option(Press) })
export type Model = typeof Model.Type

export const scrollSlopPixels = 10

export const initial: Model = { press: Option.none() }

export const Message = defineMessageUnion({
  PressedRow: { id: HabitId, at: Schema.Finite, x: Schema.Finite, y: Schema.Finite, avoid: Schema.Boolean },
  MovedRow: { id: HabitId, x: Schema.Finite, y: Schema.Finite },
  ScrolledPage: {},
  HeldRow: { id: HabitId, startedAt: Schema.Finite },
  ReleasedRow: { id: HabitId },
  TappedRow: { id: HabitId, avoid: Schema.Boolean },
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

const settled = (press: Press, outcome: Press["outcome"]): Model => ({ press: Option.some({ ...press, outcome }) })

const isPending = (model: Model, id: HabitId): boolean =>
  Option.exists(pressing(model, id), (press) => press.outcome === "pending")

const isLiveHold = (model: Model, id: HabitId, startedAt: number): boolean =>
  Option.exists(pressing(model, id), (press) => press.startedAt === startedAt && press.outcome === "pending")

const holdOutcome = (avoid: boolean, id: HabitId): OutMessage =>
  avoid ? OutMessage.Slipped({ id }) : OutMessage.Undone({ id })

const held = (model: Model, id: HabitId, startedAt: number): Return =>
  Option.match(
    Option.filter(model.press, () => isLiveHold(model, id, startedAt)),
    {
      onNone: () => ({ model }),
      onSome: (press) => ({ model: settled(press, "held"), outMessage: holdOutcome(press.avoid, id) })
    }
  )

const isScroll = (press: Press, x: number, y: number): boolean =>
  Math.hypot(x - press.x, y - press.y) > scrollSlopPixels

const moved = (model: Model, id: HabitId, x: number, y: number): Model =>
  Option.match(
    Option.filter(pressing(model, id), (press) => press.outcome === "pending" && isScroll(press, x, y)),
    { onNone: () => model, onSome: (press) => settled(press, "cancelled") }
  )

const scrolled = (model: Model): Model =>
  Option.match(
    Option.filter(model.press, (press) => press.outcome === "pending"),
    { onNone: () => model, onSome: (press) => settled(press, "cancelled") }
  )

const left = (model: Model, id: HabitId): Model =>
  Option.match(
    Option.filter(pressing(model, id), (press) => press.outcome === "pending"),
    { onNone: () => model, onSome: (press) => settled(press, "cancelled") }
  )

const wasSettled = (model: Model, id: HabitId): boolean =>
  Option.exists(pressing(model, id), (press) => press.outcome !== "pending")

const release = (model: Model, id: HabitId): Return => ({ model: wasSettled(model, id) ? model : released })

const tapped = (model: Model, id: HabitId, avoid: boolean): Return => {
  if (wasSettled(model, id)) return { model: released }
  if (avoid) return { model: released }

  return { model: released, outMessage: OutMessage.Logged({ id }) }
}

const keyed = (model: Model, id: HabitId, key: string, avoid: boolean): Return => {
  if (key === "Enter" || key === " ")
    return { model, outMessage: avoid ? OutMessage.Slipped({ id }) : OutMessage.Logged({ id }) }
  if (key === "Backspace" || key === "Delete") return { model, outMessage: OutMessage.Undone({ id }) }

  return { model }
}

export const update = (model: Model, message: Message): Return =>
  Message.match<Return>(message, {
    PressedRow: ({ id, at, x, y, avoid }) => ({
      model: { press: Option.some({ id, startedAt: at, x, y, avoid, outcome: "pending" }) },
      commands: [WaitForHold({ id, startedAt: at })]
    }),
    HeldRow: ({ id, startedAt }) => held(model, id, startedAt),
    MovedRow: ({ id, x, y }) => ({ model: moved(model, id, x, y) }),
    ScrolledPage: () => ({ model: scrolled(model) }),
    ReleasedRow: ({ id }) => release(model, id),
    TappedRow: ({ id, avoid }) => tapped(model, id, avoid),
    LeftRow: ({ id }) => ({ model: left(model, id) }),
    KeyedRow: ({ id, key, avoid }) => keyed(model, id, key, avoid),
    PressedAddHabit: () => ({ model, outMessage: OutMessage.AddHabit() })
  })

export const isHolding = isPending

export const isPressing = (model: Model): boolean => Option.exists(model.press, (press) => press.outcome === "pending")
