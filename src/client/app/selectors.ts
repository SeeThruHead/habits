import type { Category } from "../../domains/catalogue/Category.ts"
import type { Habit } from "../../domains/catalogue/Habit.ts"
import type { Preferences } from "../../domains/identity/Preferences.ts"
import type { Counts } from "../../features/log/contract.ts"
import { lastDays } from "../../kernel/Series.ts"
import { activeDoHabits, longDate, weekLabels, weekdayOf } from "../lib/derive.ts"
import * as Progress from "../lib/progress.ts"
import type { HabitProgress } from "../lib/progress.ts"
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

const days = (count: number) => (count === 1 ? "1 day" : `${count} days`)

const avoidNote = (habit: Habit, progress: HabitProgress): string => {
  if (progress.count > 0) return "Hold to take it back"

  return habit.streak ? `${days(progress.streak)} clean` : "Hold if you slipped"
}

const thisWeek = (habit: Habit, progress: HabitProgress) => `${progress.doneThisWeek} of ${habit.perWeek} this week`

const noteFor = (habit: Habit, progress: HabitProgress): string => {
  if (habit.kind === "avoid") return avoidNote(habit, progress)
  if (progress.makeUpFor !== null) return `Make up ${weekdayOf(progress.makeUpFor)} · ${thisWeek(habit, progress)}`
  if (habit.perWeek < 7) return thisWeek(habit, progress)
  if (habit.measure === "health") return "From Apple Health"

  return habit.streak && progress.streak > 1 ? `${progress.streak} days in a row` : ""
}

const progressOf = (data: Data) => {
  const history = Progress.historyOf(data.counts)

  return (habit: Habit): HabitProgress => Progress.of(habit, history)
}

export const todayRows = (data: Data): ReadonlyArray<Row> => {
  const progress = progressOf(data)

  return active(data).flatMap((habit) => {
    const today = progress(habit)
    if (!today.asked) return []

    return [
      {
        id: habit.id,
        name: habit.name,
        hue: habit.hue,
        kind: rowKind(habit),
        slot: habit.slot,
        value: today.count,
        target: habit.kind === "avoid" ? 0 : habit.target,
        unit: habit.unit,
        note: noteFor(habit, today),
        done: today.done,
        due: today.due
      }
    ]
  })
}

export const todayHeader = (data: Data) => ({
  weekday: weekdayOf(data.counts.today),
  date: longDate(data.counts.today)
})

export const progressLanes = (data: Data): ReadonlyArray<CategoryLane> => {
  const progress = progressOf(data)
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
              values: progress(habit).values
            }))
          }
        ]
  })
}

export const calendar = (data: Data) => ({
  weekLabels: weekLabels(data.counts.today, 26),
  elapsedInWeek: Progress.elapsedInWeek(data.counts.today)
})

export const recentRates = (data: Data): ReadonlyMap<string, number | null> => {
  const progress = progressOf(data)

  return new Map(
    data.habits.map((habit) => [habit.id, Progress.windowScore(progress(habit).values, Progress.recentDays)])
  )
}

const stepGoal = (habits: ReadonlyArray<Habit>) => habits.find((habit) => habit.measure === "health")?.target ?? 10000

export const dashboardData = (data: Data): DashData => {
  const progress = progressOf(data)
  const today = data.counts.today
  const habits = active(data)
  const steps = habits.find((habit) => habit.measure === "health" && habit.kind === "do")

  return {
    habits: habits.map((habit) => {
      const summary = progress(habit)

      return {
        id: habit.id,
        name: habit.name,
        category: habit.categoryId,
        hue: habit.hue,
        slot: habit.slot,
        kind: habit.kind,
        weight: habit.weight,
        values: summary.values,
        slips: summary.dailyCounts,
        streak: summary.streak,
        perWeek: habit.perWeek,
        doneThisWeek: summary.doneThisWeek,
        done: summary.done,
        due: summary.due
      }
    }),
    categories: data.categories.map((category) => ({ id: category.id, name: category.name, hue: category.hue })),
    steps: steps === undefined ? [] : lastDays(progress(steps).dailyCounts, 183),
    stepGoal: stepGoal(habits),
    ...calendar(data),
    dateLabel: `${weekdayOf(today)}, ${longDate(today)}`
  }
}
