import { assert, describe, it } from "@effect/vitest"
import { Day, addDays } from "../../kernel/Day.ts"
import { HabitId } from "../../kernel/Ids.ts"
import * as Plan from "../../domains/progress/Plan.ts"
import * as Progress from "./progress.ts"

const today = Day.make("2026-10-18")
const ago = (days: number) => addDays(today, -days)
const id = HabitId.make("01900000-0000-7000-8000-a00000000001")
const counts = (rows: ReadonlyArray<readonly [number, number]>) => ({
  today,
  from: ago(13),
  counts: rows.map(([days, count]) => ({ habitId: id, day: ago(days), count }))
})
const vitamins = { id, kind: "do" as const, target: 1, perWeek: 7, restDays: 0, makeUp: true, trackedSince: ago(2) }

describe("progress for the client", () => {
  it("sums up one habit for today: done or due, asked for today, owed, its count, streak and week", () => {
    const history = Progress.historyOf(
      counts([
        [0, 1],
        [1, 1],
        [5, 1]
      ])
    )
    const done = Progress.of(vitamins, history)
    const weekly = { ...vitamins, perWeek: 2, restDays: 1, trackedSince: ago(13) }
    const asked = Plan.assigned(weekly, today)[0] ?? today
    const owed = Progress.of(weekly, { ...Progress.historyOf(counts([])), today: addDays(asked, 1) })
    const candy = Progress.of({ ...vitamins, kind: "avoid" }, history)

    assert.deepInclude(done, {
      done: true,
      due: true,
      asked: true,
      makeUpFor: null,
      count: 1,
      streak: 2,
      doneThisWeek: 1
    })
    assert.deepStrictEqual(done.values.slice(-4), [null, 0, 1, 1])
    assert.deepInclude(owed, { due: true, asked: true, makeUpFor: asked })
    assert.deepInclude(candy, { done: false, due: false, streak: 0 })
    assert.deepStrictEqual(candy.dailyCounts.slice(-2), [1, 1])
  })

  it("scores habits together over a window, with untracked days left out, and says when there is none", () => {
    const values = Progress.combined([
      { weight: 1, values: [null, 1, 0] },
      { weight: 1, values: [null, null, 1] }
    ])

    assert.deepStrictEqual(values, [null, 1, 0.5])
    assert.strictEqual(Progress.windowScore(values, 3), 75)
    assert.strictEqual(Progress.trackedDays(values), 2)
    assert.strictEqual(Progress.scoreText(Progress.windowScore([null], 1)), "–")
    assert.strictEqual(Progress.scoreText(75), "75")
  })

  it("progressFor reads the counts once and answers for any habit", () => {
    const progress = Progress.progressFor(counts([[0, 1]]))

    assert.isTrue(progress(vitamins).done)
    assert.strictEqual(Progress.recentDays, 28)
  })
})
