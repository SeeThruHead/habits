import type { Category } from "../../domains/catalogue/Category.ts"
import type { Habit } from "../../domains/catalogue/Habit.ts"
import type { Preferences } from "../../domains/identity/Preferences.ts"
import type { Counts } from "../../features/log/contract.ts"
import type { Day } from "../../kernel/Day.ts"
import {
  activeDays,
  activeDoHabits,
  countOn,
  daysOf,
  doneThisWeek,
  elapsedInWeek,
  indexCounts,
  isDone,
  isResting,
  longDate,
  slipsOf,
  streakOf,
  valuesOf,
  weekLabels,
  weekdayOf
} from "../lib/derive.ts"
import type { CountIndex } from "../lib/derive.ts"
import { lastDays, percent } from "../lib/series.ts"
import type { Data as DashData } from "../pages/dashboard/data.ts"
import type { CategoryLane } from "../pages/progress/ProgressPage.ts"
import type { Row, RowKind } from "../pages/today/TodayPage.ts"

export type Data = {
  readonly preferences: Preferences
  readonly categories: ReadonlyArray<Category>
  readonly habits: ReadonlyArray<Habit>
  readonly counts: Counts
}

const active = (data: Data) => data.habits.filter((habit) => !habit.archived)

const rowKind = (habit: Habit): RowKind => {
  if (habit.kind === "avoid") return "avoid"
  if (habit.measure === "health") return "measured"
  if (habit.measure === "count") return "count"

  return "check"
}

const noteFor = (habit: Habit, index: CountIndex, today: Day): string => {
  if (habit.kind === "avoid") return countOn(index, habit.id, today) === 0 ? "Tap if you slipped" : ""
  if (isResting(habit, index, today))
    return `Rest day · ${doneThisWeek(habit, index, today)} of ${habit.perWeek} this week`
  if (habit.perWeek < 7) return `${doneThisWeek(habit, index, today)} of ${habit.perWeek} this week`
  if (habit.measure === "health") return "From Apple Health"
  const streak = streakOf(habit, index, today)

  return habit.streak && streak > 1 ? `${streak} days in a row` : ""
}

export const todayRows = (data: Data): ReadonlyArray<Row> => {
  const index = indexCounts(data.counts.counts)
  const today = data.counts.today

  return active(data).map((habit) => ({
    id: habit.id,
    name: habit.name,
    hue: habit.hue,
    kind: rowKind(habit),
    slot: habit.slot,
    value: countOn(index, habit.id, today),
    target: habit.kind === "avoid" ? 0 : habit.target,
    unit: habit.unit,
    note: noteFor(habit, index, today),
    resting: isResting(habit, index, today)
  }))
}

export const todayHeader = (data: Data) => ({
  weekday: weekdayOf(data.counts.today),
  date: longDate(data.counts.today)
})

export const progressLanes = (data: Data): ReadonlyArray<CategoryLane> => {
  const index = indexCounts(data.counts.counts)
  const days = daysOf(data.counts)
  const habits = activeDoHabits(data.habits)

  return data.categories.flatMap((category) => {
    const members = habits.filter((habit) => habit.categoryId === category.id)

    return members.length === 0
      ? []
      : [
          {
            id: category.id,
            name: category.name,
            hue: category.hue,
            habits: members.map((habit) => ({
              id: habit.id,
              name: habit.name,
              weight: habit.weight,
              values: valuesOf(habit, index, days)
            }))
          }
        ]
  })
}

export const calendar = (data: Data) => ({
  weekLabels: weekLabels(data.counts.today, 26),
  elapsedInWeek: elapsedInWeek(data.counts.today),
  activeDays: activeDays(data.counts)
})

export const recentRates = (data: Data): ReadonlyMap<string, number> => {
  const index = indexCounts(data.counts.counts)
  const days = daysOf(data.counts)

  return new Map(data.habits.map((habit) => [habit.id, percent(lastDays(valuesOf(habit, index, days), 28)) / 100]))
}

const stepGoal = (habits: ReadonlyArray<Habit>) => habits.find((habit) => habit.measure === "health")?.target ?? 10000

export const dashboardData = (data: Data): DashData => {
  const index = indexCounts(data.counts.counts)
  const days = daysOf(data.counts)
  const today = data.counts.today
  const habits = active(data)
  const steps = habits.find((habit) => habit.measure === "health" && habit.kind === "do")

  return {
    habits: habits.map((habit) => ({
      id: habit.id,
      name: habit.name,
      category: habit.categoryId,
      hue: habit.hue,
      slot: habit.slot,
      kind: habit.kind,
      weight: habit.weight,
      values: valuesOf(habit, index, days),
      slips: slipsOf(habit, index, days),
      streak: streakOf(habit, index, today),
      perWeek: habit.perWeek,
      doneThisWeek: doneThisWeek(habit, index, today),
      doneToday: isDone(habit, countOn(index, habit.id, today))
    })),
    categories: data.categories.map((category) => ({ id: category.id, name: category.name, hue: category.hue })),
    steps: steps === undefined ? [] : slipsOf(steps, index, days),
    stepGoal: stepGoal(habits),
    ...calendar(data),
    activeDays: activeDays(data.counts),
    dateLabel: `${weekdayOf(today)}, ${longDate(today)}`
  }
}
