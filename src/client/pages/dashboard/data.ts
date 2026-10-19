import type { Slot } from "../../../domains/catalogue/Habit.ts"
import type { Hue } from "../../../domains/catalogue/Hue.ts"
import type { CategoryId, HabitId } from "../../../kernel/Ids.ts"
import type { Weeks } from "../../lib/range.ts"
import { beforeLast, columnAverage, lastDays, percent, visibleDays } from "../../lib/series.ts"
import type { Look } from "../../theme/themes.ts"

export type DashHabit = {
  readonly id: HabitId
  readonly name: string
  readonly category: CategoryId
  readonly hue: Hue
  readonly slot: Slot
  readonly kind: "do" | "avoid"
  readonly weight: number
  readonly values: ReadonlyArray<number>
  readonly slips: ReadonlyArray<number>
  readonly streak: number
  readonly perWeek: number
  readonly doneThisWeek: number
  readonly doneToday: boolean
}

export type DashCategory = { readonly id: CategoryId; readonly name: string; readonly hue: Hue }

export type Data = {
  readonly habits: ReadonlyArray<DashHabit>
  readonly categories: ReadonlyArray<DashCategory>
  readonly steps: ReadonlyArray<number>
  readonly stepGoal: number
  readonly weekLabels: ReadonlyArray<string>
  readonly elapsedInWeek: number
  readonly activeDays: number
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

export const scoredDays = (view: View) => Math.min(days(view), view.data.activeDays)

export const hasPrevious = (view: View) => view.data.activeDays >= days(view) * 2

export const settledFor = 14

export const scoreOf = (values: ReadonlyArray<number>, count: number) => percent(lastDays(values, count))

export const previousScore = (values: ReadonlyArray<number>, count: number) =>
  percent(lastDays(beforeLast(values, count), count))

export const doHabits = (data: Data) => data.habits.filter((habit) => habit.kind === "do")

const weightedValues = (habits: ReadonlyArray<DashHabit>) =>
  columnAverage(habits.flatMap((habit) => Array.from({ length: habit.weight }, () => habit.values)))

export const overall = (data: Data) => weightedValues(doHabits(data))

export const categoryValues = (data: Data, id: CategoryId) =>
  weightedValues(doHabits(data).filter((habit) => habit.category === id))

export const slotProgress = (data: Data, slot: Slot) => {
  const habits = doHabits(data).filter((habit) => habit.slot === slot)

  return { done: habits.filter((habit) => habit.doneToday).length, due: habits.length }
}

export const laneOf = (view: View, hue: string, values: ReadonlyArray<number>) => ({
  look: view.look,
  hue,
  values,
  weeks: view.weeks,
  elapsedInWeek: view.data.elapsedInWeek
})

export const signed = (value: number) => `${value >= 0 ? "+" : ""}${value}`
