import { assert, describe, it } from "@effect/vitest"
import { Arbitrary, Schema } from "effect"
import { avoid, daily, daysAgo, historyOf, today } from "./fixtures.testing.ts"
import * as Score from "./Score.ts"

const Values = Schema.Array(Schema.NullOr(Schema.Finite.check(Schema.isBetween({ minimum: 0, maximum: 1 }))))

describe("Score", () => {
  it("a day scores the share of the target done, a clean day scores 1, and an untracked day has no score", () => {
    const water = { ...daily, target: 2, trackedSince: daysAgo(1) }
    const history = historyOf([
      [0, 3],
      [1, 1],
      [2, 2]
    ])

    assert.deepStrictEqual(Score.series(water, history, [daysAgo(2), daysAgo(1), today]), [null, 0.5, 1])
    assert.deepStrictEqual(Score.series(avoid, historyOf([[1, 1]]), [daysAgo(1), today]), [0, 1])
  })

  it("habits combine by weight on each day, leaving out the ones not tracked that day", () => {
    assert.deepStrictEqual(
      Score.combine([
        { weight: 2, values: [1, 0, null] },
        { weight: 1, values: [0, 1, null] },
        { weight: 1, values: [null, null, null] }
      ]),
      [2 / 3, 1 / 3, null]
    )
    assert.deepStrictEqual(Score.combine([]), [])
  })

  it("a score is the percentage over the tracked days in a window, and none when nothing was tracked", () => {
    assert.strictEqual(Score.percent([0, 1, 1, null]), 67)
    assert.isNull(Score.percent([null, null]))
    assert.strictEqual(Score.window([0, 0, 1, 1], 2), 100)
    assert.strictEqual(Score.previousWindow([0, 1, 1, 1], 2), 50)
    assert.deepStrictEqual(Score.weekly([1, 1, 1, 1, 1, 1, 1, null, 0]), [1, 0])
    assert.deepStrictEqual(Score.weekly([null]), [null])
    assert.strictEqual(Score.trackedDays([null, 0, 1]), 2)
    assert.strictEqual(Score.fullDays([null, 0.5, 1, 1]), 2)
  })

  it.prop(
    "days that weren't tracked never change a score",
    {
      values: Arbitrary.schema(Values),
      gaps: Arbitrary.schema(Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 5 })))
    },
    ({ values, gaps }) => {
      const padded = [...Array.from({ length: gaps }, () => null), ...values]

      assert.strictEqual(Score.percent(padded), Score.percent(values))
    }
  )

  it.prop(
    "one habit on its own scores the same as itself, whatever its weight",
    {
      values: Arbitrary.schema(Values),
      weight: Arbitrary.schema(Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 5 })))
    },
    ({ values, weight }) => {
      assert.deepStrictEqual(
        Score.combine([{ weight, values }]).map((value) => (value === null ? null : Math.round(value * 1e9) + 0)),
        values.map((value) => (value === null ? null : Math.round(value * 1e9) + 0))
      )
    }
  )
})
