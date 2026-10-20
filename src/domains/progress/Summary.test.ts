import { assert, describe, it } from "@effect/vitest"
import { avoid, daily, daysAgo, historyOf } from "./fixtures.testing.ts"
import * as Summary from "./Summary.ts"

describe("Summary", () => {
  it("sums up a habit today: how it stands, its count, streak, week, daily scores and counts", () => {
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
    assert.deepStrictEqual(Summary.of(avoid, historyOf([[0, 1]])).dailyCounts.slice(-1), [1])
  })

  it("a habit is due today unless it isn't tracked yet, isn't asked for today, or is one you avoid", () => {
    const history = historyOf([[1, 1]])
    const weekly = { ...daily, perWeek: 1 }
    const asked = Summary.isAskedToday(Summary.of(weekly, history))

    assert.isTrue(Summary.isDue(Summary.of(daily, history)))
    assert.strictEqual(Summary.isDue(Summary.of(weekly, history)), asked)
    assert.isFalse(Summary.isDue(Summary.of(avoid, history)))
    assert.isTrue(Summary.isAskedToday(Summary.of(avoid, history)))
    assert.isFalse(Summary.isDoneToday(Summary.of(daily, history)))
    assert.isTrue(Summary.isDoneToday(Summary.of(daily, historyOf([[0, 1]]))))
    assert.isFalse(Summary.isDue(Summary.of({ ...daily, trackedSince: daysAgo(-1) }, history)))
  })
})
