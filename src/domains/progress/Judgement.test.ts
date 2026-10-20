import { assert, describe, it } from "@effect/vitest"
import { addDays, weekStart } from "../../kernel/Day.ts"
import type { Day } from "../../kernel/Day.ts"
import { HabitId } from "../../kernel/Ids.ts"
import { avoid, daily, daysAgo, historyAt, historyOf, today } from "./fixtures.testing.ts"
import { judge } from "./Judgement.ts"
import * as Plan from "./Plan.ts"
import type { Rules } from "./Rules.ts"

const sunday = weekStart(today)
const saturday = addDays(sunday, 6)
const week = Array.from({ length: 7 }, (_, offset) => addDays(sunday, offset))

const twice: Rules = { ...daily, perWeek: 2, restDays: 1 }
const [first = sunday, second = sunday] = Plan.assigned(twice, sunday)

const once = Array.from({ length: 20 }, (_, index) => ({
  ...daily,
  id: HabitId.make(`01900000-0000-7000-8000-b000000000${String(index).padStart(2, "0")}`),
  perWeek: 1
})).find((habit) => (Plan.assigned(habit, sunday)[0] ?? sunday) >= addDays(sunday, 2)) ?? { ...daily, perWeek: 1 }
const onceOn = Plan.assigned(once, sunday)[0] ?? sunday

const tags = (rules: Rules, now: Day, counts: ReadonlyArray<readonly [Day, number]>, days: ReadonlyArray<Day>) =>
  days.map((day) => judge(rules, historyAt(now, counts, rules.id), day)._tag)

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

  it("a weekly habit is asked for only on its days; the others are off and cost nothing", () => {
    const judged = tags(twice, addDays(saturday, 1), [], week)

    assert.deepStrictEqual(
      judged,
      week.map((day) => (day === first || day === second ? "Missed" : "Off"))
    )
  })

  it("a missed day can be made up later in the week, and then it no longer counts as missed", () => {
    const after = addDays(first, 1)

    assert.deepStrictEqual(judge(twice, historyAt(after, []), after), { _tag: "MakeUp", for: first })
    assert.deepStrictEqual(tags(twice, after, [[after, 1]], [first, after]), ["MadeUp", "Done"])
  })

  it("a habit that doesn't allow make-ups fails the day it misses; doing it later only counts toward the next day", () => {
    const strict = { ...twice, makeUp: false }
    const after = addDays(first, 1)

    assert.deepStrictEqual(tags(strict, after, [], [first, after]), ["Missed", "Off"])
    assert.deepStrictEqual(tags(strict, second, [[after, 1]], [first, after, second]), ["Missed", "Done", "Off"])
  })

  it("a make-up is owed only until the week ends", () => {
    const nextSunday = addDays(sunday, 7)
    const owed = tags(twice, nextSunday, [], [first, second])

    assert.deepStrictEqual(owed, ["Missed", "Missed"])
    assert.notStrictEqual(judge(twice, historyAt(nextSunday, []), nextSunday)._tag, "MakeUp")
  })

  it("doing it early covers the next day it was asked for, and doing it beyond the week's sessions is extra", () => {
    const early = addDays(sunday, 0)
    const alsoEarly = addDays(sunday, 1)

    assert.deepStrictEqual(tags(once, saturday, [[early, 1]], [early, onceOn]), ["Done", "Off"])
    assert.deepStrictEqual(
      tags(
        once,
        saturday,
        [
          [early, 1],
          [alsoEarly, 1]
        ],
        [early, alsoEarly]
      ),
      ["Done", "Extra"]
    )
  })

  it("the day it was asked for is due today, whatever came before", () => {
    assert.deepStrictEqual(judge(once, historyAt(onceOn, [], once.id), onceOn), { _tag: "Missed" })
    assert.deepStrictEqual(judge(once, historyAt(onceOn, [[onceOn, 1]], once.id), onceOn), { _tag: "Done" })
  })

  it("days after today are off", () => {
    assert.deepStrictEqual(judge(daily, historyOf([]), addDays(today, 1)), { _tag: "Off" })
  })

  it("an avoided habit is clean until a slip", () => {
    const history = historyOf([[1, 1]])

    assert.deepStrictEqual(judge(avoid, history, today), { _tag: "Clean" })
    assert.deepStrictEqual(judge(avoid, history, daysAgo(1)), { _tag: "Slipped", slips: 1 })
  })
})
