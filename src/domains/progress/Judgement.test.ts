import { assert, describe, it } from "@effect/vitest"
import { avoid, daily, daysAgo, historyOf, today } from "./fixtures.testing.ts"
import { judge } from "./Judgement.ts"

describe("Judgement", () => {
  it("a day before the habit was tracked is untracked, whatever was logged", () => {
    const late = { ...daily, trackedSince: daysAgo(1) }

    assert.strictEqual(judge(late, historyOf([[2, 1]]), daysAgo(2))._tag, "Untracked")
  })

  it("a habit is done at its target, partly done below it, and missed with nothing logged", () => {
    const water = { ...daily, target: 4 }
    const history = historyOf([
      [0, 4],
      [1, 1]
    ])

    assert.deepStrictEqual(judge(water, history, today), { _tag: "Done" })
    assert.deepStrictEqual(judge(water, history, daysAgo(1)), { _tag: "Partial", fraction: 0.25 })
    assert.deepStrictEqual(judge(water, history, daysAgo(2)), { _tag: "Missed" })
  })

  it("a rest day after the habit was done is resting, not missed", () => {
    assert.deepStrictEqual(judge({ ...daily, restDays: 1 }, historyOf([[1, 1]]), today), { _tag: "Resting" })
  })

  it("an avoided habit is clean until a slip", () => {
    const history = historyOf([[1, 1]])

    assert.deepStrictEqual(judge(avoid, history, today), { _tag: "Clean" })
    assert.deepStrictEqual(judge(avoid, history, daysAgo(1)), { _tag: "Slipped", slips: 1 })
  })
})
