import { describe, expect, it } from "vitest"
import { Count } from "../../domains/tracking/DayCount.ts"
import { RestDays, Target } from "../../domains/catalogue/Habit.ts"
import { Day, addDays } from "../../kernel/Day.ts"
import { habits, categories } from "../sample/sample.ts"
import * as D from "./derive.ts"
import * as S from "./series.ts"
import { Weeks, weekOptions } from "./range.ts"
import { Schema } from "effect"

const required = <A>(value: A | undefined): A => {
  if (value === undefined) throw new Error("sample fixture is missing")

  return value
}

const habit = required(habits[0])
const other = required(habits[1])
const today = Day.make("2026-10-18")
const row = (offset: number, count = 1) => ({
  habitId: habit.id,
  day: addDays(today, offset),
  count: Count.make(count)
})

describe("history calculations", () => {
  it("adds, removes, and clamps counts without changing unrelated records", () => {
    const unrelated = { ...row(0), habitId: other.id }
    const source = [row(-1), row(0, 2), unrelated]
    expect(D.withCount(source, habit.id, today, -1)).toEqual([row(-1), unrelated, row(0)])
    expect(D.withCount(source, habit.id, today, -9)).toEqual([row(-1), unrelated])
    expect(D.withCount([], habit.id, today, 1)).toEqual([row(0)])
    expect(D.withCount([], habit.id, today, -1)).toEqual([])
    expect(source).toEqual([row(-1), row(0, 2), unrelated])
    expect(D.countOn(D.indexCounts(source), other.id, addDays(today, -1))).toBe(0)
  })
  it("computes normalized completion separately from avoid slips", () => {
    const counted = { ...habit, target: Target.make(2) }
    const index = D.indexCounts([row(-1), row(0, 3)])
    const days = [addDays(today, -2), addDays(today, -1), today]
    expect(D.valuesOf(counted, index, days)).toEqual([0, 0.5, 1])
    expect(D.slipsOf(counted, index, days)).toEqual([0, 1, 3])
    expect(D.isDone(counted, 1)).toBe(false)
    expect(D.isDone(counted, 2)).toBe(true)
    expect(D.isDone({ ...counted, kind: "avoid" }, 4)).toBe(false)
  })
  it("keeps yesterday's streak alive before today's completion and caps long history", () => {
    expect(D.streakOf(habit, D.indexCounts([row(-1), row(-2)]), today)).toBe(2)
    expect(D.streakOf(habit, D.indexCounts([row(0), row(-1), row(-3)]), today)).toBe(2)
    expect(D.streakOf(habit, D.indexCounts([]), today)).toBe(0)
    const continuous = Array.from({ length: 3651 }, (_, n) => row(-n))
    expect(D.streakOf(habit, D.indexCounts(continuous), today)).toBe(3650)
  })
  it("only rests within the configured window and never when already completed", () => {
    const resting = { ...habit, restDays: RestDays.make(2) }
    const index = D.indexCounts([row(-2)])
    expect(D.isResting(habit, index, today)).toBe(false)
    expect(D.isResting(resting, index, today)).toBe(true)
    expect(D.lastDoneBefore(resting, index, today)).toBe(2)
    expect(D.isResting(resting, D.indexCounts([row(0), row(-1)]), today)).toBe(false)
    expect(D.isResting(resting, D.indexCounts([row(-3)]), today)).toBe(false)
  })
  it("uses inclusive Sunday-based calendar ranges and earliest activity", () => {
    const wednesday = Day.make("2026-10-21")
    expect(D.weekDays(wednesday)).toEqual(["2026-10-18", "2026-10-19", "2026-10-20", "2026-10-21"])
    expect(D.elapsedInWeek(wednesday)).toBe(4)
    expect(D.doneThisWeek(habit, D.indexCounts([row(-1), row(0), row(2)]), wednesday)).toBe(2)
    expect(D.daysOf({ from: today, today: wednesday, counts: [] })).toEqual(D.weekDays(wednesday))
    expect(D.activeDays({ from: today, today, counts: [] })).toBe(1)
    expect(D.activeDays({ from: today, today, counts: [row(-3), row(-1), row(-5)] })).toBe(6)
    expect(D.shortDate(today)).toBe("Oct 18")
    expect(D.longDate(today)).toBe("October 18")
    expect(D.weekdayOf(wednesday)).toBe("Wednesday")
    expect(D.weekLabels(today, 2)).toEqual(["Oct 11", "Oct 18"])
  })
  it("filters active positive habits and computes weighted series", () => {
    expect(D.activeDoHabits([habit, { ...other, archived: true }, { ...other, kind: "avoid" }])).toEqual([habit])
    expect(
      D.habitsIn([habit, other], required(categories.find((category) => category.id === habit.categoryId)))
    ).toEqual([habit, other])
    expect(
      D.weighted([
        { weight: 2, values: [1, 0] },
        { weight: 1, values: [0, 1] }
      ])
    ).toEqual([2 / 3, 1 / 3])
  })
})

describe("chart series", () => {
  it("handles empty, incomplete, and uneven data", () => {
    expect(S.average([])).toBe(0)
    expect(S.average([1, 2, 3])).toBe(2)
    expect(S.chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
    expect(S.lastDays([1, 2, 3], 2)).toEqual([2, 3])
    expect(S.lastDays([1], 7)).toEqual([1])
    expect(S.beforeLast([1, 2, 3], 2)).toEqual([1])
    expect(S.beforeLast([1], 7)).toEqual([])
    expect(S.columnAverage([])).toEqual([])
    expect(S.columnAverage([[1, 1], [0]])).toEqual([0.5, 0.5])
    expect(S.percent([0, 1, 1])).toBe(67)
    expect(S.weeklyAverages([1, 1, 1, 1, 1, 1, 1, 0])).toEqual([1, 0])
    expect(S.visibleDays(4, 3)).toBe(24)
    expect(S.isWeekly(4)).toBe(false)
    expect(S.isWeekly(12)).toBe(true)
    expect(weekOptions.map((option) => Schema.decodeUnknownSync(Weeks)(option.value))).toEqual([4, 12, 26])
  })
})
