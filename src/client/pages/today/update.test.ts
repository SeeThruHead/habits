import { assert, describe, it } from "@effect/vitest"
import { Effect, Fiber } from "effect"
import { TestClock } from "effect/testing"
import { HabitId } from "../../../kernel/Ids.ts"
import { Message, initial, update } from "./update.ts"

const id = HabitId.make("01900000-0000-7000-8000-0000000000a1")

describe("holding a row", () => {
  it.effect("asks to undo only once the press has lasted the full hold time", () =>
    Effect.gen(function* () {
      const pressed = update(initial, Message.PressedRow({ id, at: 1000 }))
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
})
