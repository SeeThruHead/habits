import { assert, describe, it } from "@effect/vitest"
import { Arbitrary, Schema } from "effect"
import { addDays, weekStart } from "../../kernel/Day.ts"
import { avoid, daily, daysAgo, historyAt, historyOf, today } from "./fixtures.testing.ts"
import * as Plan from "./Plan.ts"
import * as Streak from "./Streak.ts"

describe("Streak", () => {
  it("a done habit's streak runs back from today, or from yesterday while today is still open", () => {
    assert.strictEqual(
      Streak.of(
        daily,
        historyOf([
          [1, 1],
          [2, 1]
        ])
      ),
      2
    )
    assert.strictEqual(
      Streak.of(
        daily,
        historyOf([
          [0, 1],
          [1, 1],
          [3, 1]
        ])
      ),
      2
    )
    assert.strictEqual(Streak.of(daily, historyOf([])), 0)
  })

  it("an avoided habit counts its clean days, today included, back to the last slip", () => {
    assert.strictEqual(Streak.of(avoid, historyOf([[9, 1]])), 9)
    assert.strictEqual(Streak.of(avoid, historyOf([[0, 1]])), 0)
  })

  it("a streak starts when the habit was tracked, not before", () => {
    const sober = { ...avoid, trackedSince: daysAgo(8) }

    assert.strictEqual(Streak.of(sober, historyOf([])), 9)
    assert.strictEqual(
      Streak.of(
        { ...daily, trackedSince: daysAgo(1) },
        historyOf([
          [0, 1],
          [1, 1],
          [2, 1]
        ])
      ),
      2
    )
  })

  it("a weekly habit's streak counts the sessions it was asked for, passing over the days off", () => {
    const twice = { ...daily, perWeek: 2, restDays: 1 }
    const done = [weekStart(today), addDays(weekStart(today), -7)].flatMap((start) =>
      Plan.assigned(twice, start).map((day) => [day, 1] as const)
    )
    const saturday = addDays(weekStart(today), 6)

    assert.strictEqual(
      Streak.of({ ...twice, trackedSince: addDays(weekStart(today), -14) }, historyAt(saturday, done)),
      4
    )
  })

  it("a streak never counts days the loaded history doesn't reach", () => {
    assert.strictEqual(Streak.of({ ...avoid, trackedSince: daysAgo(30) }, historyOf([], daysAgo(4))), 5)
  })

  it.prop(
    "no streak is longer than the days since the habit was tracked",
    { ago: Arbitrary.schema(Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 40 }))) },
    ({ ago }) => {
      const since = { ...avoid, trackedSince: daysAgo(ago) }

      assert.isAtMost(Streak.of(since, historyOf([])), ago + 1)
      assert.isAtMost(
        Streak.of(
          { ...since, kind: "do" },
          historyOf([
            [0, 1],
            [ago + 1, 1]
          ])
        ),
        ago + 1
      )
    }
  )
})
