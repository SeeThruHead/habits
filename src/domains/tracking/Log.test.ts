import { assert, describe, it } from "@effect/vitest"
import { Day } from "../../kernel/Day.ts"
import * as Log from "./Log.ts"

describe("Log", () => {
  it("a day takes taps up to its limit, and an undo only when something was logged", () => {
    assert.isTrue(Log.canLog(0, 1))
    assert.isFalse(Log.canLog(1, 1))
    assert.isTrue(Log.canUndo(1))
    assert.isFalse(Log.canUndo(0))
    assert.isTrue(Log.allows("log", 2, 3))
    assert.isFalse(Log.allows("undo", 0, 3))
  })

  it("nothing is logged ahead of today", () => {
    assert.isTrue(Log.isFuture(Day.make("2026-10-21"), Day.make("2026-10-20")))
    assert.isFalse(Log.isFuture(Day.make("2026-10-20"), Day.make("2026-10-20")))
  })

  it("holding an avoided habit records a slip, and holding again takes it back", () => {
    assert.strictEqual(Log.holdOnAvoided(0), "log")
    assert.strictEqual(Log.holdOnAvoided(1), "undo")
  })
})
