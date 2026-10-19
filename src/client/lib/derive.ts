import { DateTime } from "effect"
import type { Category } from "../../domains/catalogue/Category.ts"
import type { Habit } from "../../domains/catalogue/Habit.ts"
import { Count } from "../../domains/tracking/DayCount.ts"
import type { DayCount } from "../../domains/tracking/DayCount.ts"
import { addDays, daysBetween, weekStart } from "../../kernel/Day.ts"
import type { Day } from "../../kernel/Day.ts"
import type { HabitId } from "../../kernel/Ids.ts"
import { columnAverage } from "./series.ts"

export type History = {
  readonly today: Day
  readonly from: Day
  readonly counts: ReadonlyArray<DayCount>
}

export type CountIndex = ReadonlyMap<string, number>

const key = (habitId: HabitId, day: Day) => `${habitId}|${day}`

export const indexCounts = (counts: ReadonlyArray<DayCount>): CountIndex =>
  new Map(counts.map((row) => [key(row.habitId, row.day), row.count]))

export const countOn = (index: CountIndex, habitId: HabitId, day: Day): number => index.get(key(habitId, day)) ?? 0

export const withCount = (
  counts: ReadonlyArray<DayCount>,
  habitId: HabitId,
  day: Day,
  change: number
): ReadonlyArray<DayCount> => {
  const current = indexCounts(counts).get(key(habitId, day)) ?? 0
  const next = Math.max(0, current + change)
  const others = counts.filter((row) => row.habitId !== habitId || row.day !== day)

  return next === 0 ? others : [...others, { habitId, day, count: Count.make(next) }]
}

export const daysOf = (history: History): ReadonlyArray<Day> =>
  Array.from({ length: daysBetween(history.from, history.today) + 1 }, (_, offset) => addDays(history.from, offset))

export const isDone = (habit: Habit, count: number): boolean => habit.kind === "do" && count >= habit.target

export const dayValue = (habit: Habit, count: number): number => Math.min(1, count / habit.target)

export const valuesOf = (habit: Habit, index: CountIndex, days: ReadonlyArray<Day>): ReadonlyArray<number> =>
  days.map((day) => dayValue(habit, countOn(index, habit.id, day)))

export const slipsOf = (habit: Habit, index: CountIndex, days: ReadonlyArray<Day>): ReadonlyArray<number> =>
  days.map((day) => countOn(index, habit.id, day))

export const streakOf = (habit: Habit, index: CountIndex, today: Day): number => {
  const doneToday = isDone(habit, countOn(index, habit.id, today))
  const start = doneToday ? today : addDays(today, -1)
  const run = (day: Day, length: number): number =>
    isDone(habit, countOn(index, habit.id, day)) && length < 3650 ? run(addDays(day, -1), length + 1) : length

  return run(start, 0)
}

export const weekDays = (today: Day): ReadonlyArray<Day> =>
  Array.from({ length: daysBetween(weekStart(today), today) + 1 }, (_, offset) => addDays(weekStart(today), offset))

export const doneThisWeek = (habit: Habit, index: CountIndex, today: Day): number =>
  weekDays(today).filter((day) => isDone(habit, countOn(index, habit.id, day))).length

export const lastDoneBefore = (habit: Habit, index: CountIndex, today: Day): number | undefined => {
  const gaps = Array.from({ length: habit.restDays }, (_, offset) => offset + 1)

  return gaps.find((gap) => isDone(habit, countOn(index, habit.id, addDays(today, -gap))))
}

export const isResting = (habit: Habit, index: CountIndex, today: Day): boolean => {
  if (habit.restDays === 0) return false
  if (isDone(habit, countOn(index, habit.id, today))) return false

  return lastDoneBefore(habit, index, today) !== undefined
}

export const elapsedInWeek = (today: Day): number => daysBetween(weekStart(today), today) + 1

const midnight = (day: Day) => DateTime.makeUnsafe(`${day}T00:00:00Z`)

const formatted = (options: Intl.DateTimeFormatOptions) => (day: Day) =>
  DateTime.formatUtc(midnight(day), { locale: "en-US", ...options })

export const shortDate = formatted({ month: "short", day: "numeric" })

export const longDate = formatted({ month: "long", day: "numeric" })

export const weekdayOf = formatted({ weekday: "long" })

export const weekLabels = (today: Day, weeks: number): ReadonlyArray<string> =>
  Array.from({ length: weeks }, (_, index) => shortDate(addDays(weekStart(today), (index - weeks + 1) * 7)))

export const weighted = (lanes: ReadonlyArray<{ readonly weight: number; readonly values: ReadonlyArray<number> }>) =>
  columnAverage(lanes.flatMap((lane) => Array.from({ length: lane.weight }, () => lane.values)))

export const activeDoHabits = (habits: ReadonlyArray<Habit>) =>
  habits.filter((habit) => !habit.archived && habit.kind === "do")

export const habitsIn = (habits: ReadonlyArray<Habit>, category: Category) =>
  habits.filter((habit) => habit.categoryId === category.id)

export const activeDays = (history: History): number => {
  const first = history.counts.reduce<Day>((earliest, row) => (row.day < earliest ? row.day : earliest), history.today)

  return daysBetween(first, history.today) + 1
}
