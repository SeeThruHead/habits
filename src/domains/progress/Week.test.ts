import { assert, describe, it } from "@effect/vitest"
import { Day } from "../../kernel/Day.ts"
import { daily, historyOf } from "./fixtures.testing.ts"
import * as Week from "./Week.ts"

describe("Week", () => {
  it("weeks start on Sunday and run to today", () => {
    const wednesday = Day.make("2026-10-21")

    assert.deepStrictEqual(
      Week.daysUpTo(wednesday),
      ["2026-10-18", "2026-10-19", "2026-10-20", "2026-10-21"].map((day) => Day.make(day))
    )
    assert.strictEqual(Week.elapsed(wednesday), 4)
  })

  it("counts the days this week the habit was done", () => {
    assert.strictEqual(
      Week.doneThisWeek(
        daily,
        historyOf([
          [0, 1],
          [3, 1],
          [8, 1]
        ])
      ),
      1
    )
  })

  it("a habit with rest days rests after it was done, until the gap is over, and never once done today", () => {
    const resting = { ...daily, restDays: 2 }

    assert.isFalse(Week.isResting(daily, historyOf([[2, 1]])))
    assert.isTrue(Week.isResting(resting, historyOf([[2, 1]])))
    assert.isFalse(Week.isResting(resting, historyOf([[3, 1]])))
    assert.isFalse(
      Week.isResting(
        resting,
        historyOf([
          [0, 1],
          [1, 1]
        ])
      )
    )
  })
})
