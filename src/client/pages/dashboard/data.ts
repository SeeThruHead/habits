import type { Slot } from "../../../domains/catalogue/Habit.ts"
import type { Hue } from "../../../domains/catalogue/Hue.ts"
import type { CategoryId, HabitId } from "../../../kernel/Ids.ts"
import { beforeLast, lastDays } from "../../../kernel/Series.ts"
import * as Progress from "../../lib/progress.ts"
import type { DayScore } from "../../lib/progress.ts"
import type { Weeks } from "../../lib/range.ts"
import { visibleDays } from "../../lib/series.ts"
import type { Look } from "../../theme/themes.ts"

export type DashHabit = {
  readonly id: HabitId
  readonly name: string
  readonly category: CategoryId
  readonly hue: Hue
  readonly slot: Slot
  readonly kind: "do" | "avoid"
  readonly weight: number
  readonly values: ReadonlyArray<DayScore>
  readonly slips: ReadonlyArray<number>
  readonly streak: number
  readonly perWeek: number
  readonly doneThisWeek: number
  readonly done: boolean
  readonly due: boolean
}

export type DashCategory = { readonly id: CategoryId; readonly name: string; readonly hue: Hue }

export type Data = {
  readonly habits: ReadonlyArray<DashHabit>
  readonly categories: ReadonlyArray<DashCategory>
  readonly steps: ReadonlyArray<number>
  readonly stepGoal: number
  readonly weekLabels: ReadonlyArray<string>
  readonly elapsedInWeek: number
  readonly dateLabel: string
}

export type View = { readonly look: Look; readonly weeks: Weeks; readonly data: Data }

export const slotLabels: { readonly [slot in Slot]: string } = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  anytime: "Any time"
}

export const days = (view: View) => visibleDays(view.weeks, view.data.elapsedInWeek)

export const settledFor = 14

export const scoreOf = (values: ReadonlyArray<DayScore>, count: number): number | null =>
  Progress.windowScore(values, count)

export const previousScore = (values: ReadonlyArray<DayScore>, count: number): number | null =>
  Progress.previousWindowScore(values, count)

export const trackedIn = (values: ReadonlyArray<DayScore>, count: number): number =>
  Progress.trackedDays(lastDays(values, count))

export const hasPrevious = (values: ReadonlyArray<DayScore>, count: number): boolean =>
  trackedIn(beforeLast(values, count), count) === count

export const doHabits = (data: Data) => data.habits.filter((habit) => habit.kind === "do")

const weightedValues = (habits: ReadonlyArray<DashHabit>) =>
  Progress.combined(habits.map((habit) => ({ weight: habit.weight, values: habit.values })))

export const overall = (data: Data) => weightedValues(doHabits(data))

export const categoryValues = (data: Data, id: CategoryId) =>
  weightedValues(doHabits(data).filter((habit) => habit.category === id))

export const slotValues = (data: Data, slot: Slot) =>
  weightedValues(
    doHabits(data)
      .filter((habit) => habit.slot === slot)
      .map((habit) => ({ ...habit, weight: 1 }))
  )

export const slotProgress = (data: Data, slot: Slot) => {
  const due = data.habits.filter((habit) => habit.slot === slot && habit.due)

  return { done: due.filter((habit) => habit.done).length, due: due.length }
}

export const laneOf = (view: View, hue: string, values: ReadonlyArray<DayScore>) => ({
  look: view.look,
  hue,
  values,
  weeks: view.weeks,
  elapsedInWeek: view.data.elapsedInWeek
})

export const signed = (value: number) => `${value >= 0 ? "+" : ""}${value}`

export const percentText = Progress.scoreText

export const weeklyTrend = (values: ReadonlyArray<DayScore>, elapsedInWeek: number): ReadonlyArray<number> =>
  Progress.weeklyScores(lastDays(values, visibleDays(26, elapsedInWeek))).flatMap((week) =>
    week === null ? [] : [week]
  )
