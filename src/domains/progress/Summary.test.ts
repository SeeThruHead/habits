import { assert, describe, it } from "@effect/vitest"
import { avoid, daily, daysAgo, historyOf } from "./fixtures.testing.ts"
import * as Summary from "./Summary.ts"

describe("Summary", () => {
  it("sums up a habit today: how it stands, its count, streak, week, daily scores and slips", () => {
    const vitamins = { ...daily, trackedSince: daysAgo(2) }
    const summary = Summary.of(
      vitamins,
      historyOf([
        [0, 1],
        [1, 1],
        [5, 1]
      ])
    )

    assert.deepStrictEqual(summary.today, { _tag: "Done" })
    assert.deepInclude(summary, { count: 1, streak: 2, doneThisWeek: 1 })
    assert.deepStrictEqual(summary.values.slice(-4), [null, 0, 1, 1])
    assert.deepStrictEqual(Summary.of(avoid, historyOf([[0, 1]])).slips.slice(-1), [1])
  })

  it("a habit is due today unless it isn't tracked yet, is resting, or is one you avoid", () => {
    const history = historyOf([[1, 1]])

    assert.isTrue(Summary.isDue(Summary.of(daily, history)))
    assert.isFalse(Summary.isDue(Summary.of({ ...daily, restDays: 1 }, history)))
    assert.isFalse(Summary.isDue(Summary.of(avoid, history)))
    assert.isFalse(Summary.isDue(Summary.of({ ...daily, trackedSince: daysAgo(-1) }, history)))
  })
})
