import { assert, describe, it } from "@effect/vitest"
import { Cause, Exit } from "effect"
import { attributesOf, flatten, outcomeOf } from "./ActionSpan.ts"

describe("ActionSpan", () => {
  it("flattens nested input into dotted keys and lists into their length", () => {
    assert.deepStrictEqual(
      flatten("input", { habitId: "h1", config: { target: 3, streak: true, tiles: [1, 2] }, note: null }),
      { "input.habitId": "h1", "input.config.target": 3, "input.config.streak": true, "input.config.tiles.length": 2 }
    )
  })

  it("tells a crash and a cancelled request apart from a refusal", () => {
    assert.deepStrictEqual(outcomeOf(Exit.die(new Error("disk gone"))), { outcome: "failed", "error.tag": "Defect" })
    assert.deepStrictEqual(outcomeOf(Exit.failCause(Cause.interrupt())), { outcome: "interrupted" })
    assert.deepStrictEqual(outcomeOf(Exit.fail("not tagged")), { outcome: "rejected", "error.tag": "UnknownError" })
  })

  it("puts the error's own fields on the span so a refusal can be searched by them", () => {
    const attributes = attributesOf({
      action: "LogHabit",
      kind: "command",
      userId: "u1",
      input: { habitId: "h1" },
      exit: Exit.fail({ _tag: "DayFull", habitId: "h1", forDay: "2026-10-18", limit: 1 })
    })

    assert.deepStrictEqual(attributes, {
      action: "LogHabit",
      "action.kind": "command",
      "user.id": "u1",
      "input.habitId": "h1",
      outcome: "rejected",
      "error.tag": "DayFull",
      "error.habitId": "h1",
      "error.forDay": "2026-10-18",
      "error.limit": 1
    })
  })
})
