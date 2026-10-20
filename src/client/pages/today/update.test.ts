import { assert, describe, it } from "@effect/vitest"
import { Effect, Fiber } from "effect"
import { TestClock } from "effect/testing"
import { HabitId } from "../../../kernel/Ids.ts"
import { Message, OutMessage, initial, update } from "./update.ts"

const id = HabitId.make("01900000-0000-7000-8000-0000000000a1")

describe("holding a row", () => {
  it.effect("asks to undo only once the press has lasted the full hold time", () =>
    Effect.gen(function* () {
      const pressed = update(initial, Message.PressedRow({ id, at: 1000, avoid: false }))
      const timer = pressed.commands?.[0]
      if (timer === undefined) return assert.fail("pressing a row should start the hold timer")

      const fiber = yield* Effect.forkChild(timer.effect)
      yield* TestClock.adjust("449 millis")
      assert.isUndefined(fiber.pollUnsafe())

      yield* TestClock.adjust("1 millis")
      const held = yield* Fiber.join(fiber)
      assert.deepStrictEqual(held, Message.HeldRow({ id, startedAt: 1000 }))
      assert.deepStrictEqual(update(pressed.model, held).outMessage?._tag, "Undone")
    })
  )

  it.effect("an avoided habit ignores a tap, and a hold records or takes back the day's slip", () =>
    Effect.gen(function* () {
      const pressed = update(initial, Message.PressedRow({ id, at: 1000, avoid: true }))
      const timer = pressed.commands?.[0]
      if (timer === undefined) return assert.fail("pressing a row should start the hold timer")

      assert.isUndefined(update(pressed.model, Message.ReleasedRow({ id })).outMessage)
      const fiber = yield* Effect.forkChild(timer.effect)
      yield* TestClock.adjust("450 millis")
      const held = yield* Fiber.join(fiber)
      assert.deepStrictEqual(update(pressed.model, held).outMessage, OutMessage.Slipped({ id }))
      assert.deepStrictEqual(
        update(initial, Message.KeyedRow({ id, key: "Enter", avoid: true })).outMessage,
        OutMessage.Slipped({ id })
      )
      assert.deepStrictEqual(
        update(initial, Message.KeyedRow({ id, key: "Enter", avoid: false })).outMessage,
        OutMessage.Logged({ id })
      )
    })
  )
})

describe("tapping a row", () => {
  it("only the browser's tap logs, so lifting a finger after a scroll or a drag logs nothing", () => {
    const pressed = update(initial, Message.PressedRow({ id, at: 1000, avoid: false })).model
    const lifted = update(pressed, Message.ReleasedRow({ id }))

    assert.isUndefined(lifted.outMessage)
    assert.deepStrictEqual(
      update(lifted.model, Message.TappedRow({ id, avoid: false })).outMessage,
      OutMessage.Logged({ id })
    )
    assert.isUndefined(update(update(pressed, Message.LeftRow({ id })).model, Message.ReleasedRow({ id })).outMessage)
  })

  it("the tap that ends a hold, and any tap on an avoided habit, log nothing", () => {
    const pressed = update(initial, Message.PressedRow({ id, at: 1000, avoid: false })).model
    const held = update(pressed, Message.HeldRow({ id, startedAt: 1000 })).model
    const lifted = update(held, Message.ReleasedRow({ id })).model
    const after = update(lifted, Message.TappedRow({ id, avoid: false }))

    assert.isUndefined(after.outMessage)
    assert.deepStrictEqual(after.model, initial)
    assert.isUndefined(update(initial, Message.TappedRow({ id, avoid: true })).outMessage)
  })
})
