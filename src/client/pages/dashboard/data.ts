import { Schema } from "effect"
import type { Weeks } from "../../lib/range.ts"
import { beforeLast, columnAverage, lastDays, percent, visibleDays } from "../../lib/series.ts"
import { Hue, Look } from "../../theme/themes.ts"

export const Slot = Schema.Literals(["morning", "afternoon", "evening", "anytime"])
export type Slot = typeof Slot.Type

export const DashHabit = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  category: Schema.String,
  hue: Hue,
  slot: Slot,
  kind: Schema.Literals(["do", "avoid"]),
  values: Schema.Array(Schema.Finite),
  streak: Schema.Finite,
  perWeek: Schema.Finite,
  doneThisWeek: Schema.Finite,
  doneToday: Schema.Boolean
})
export type DashHabit = typeof DashHabit.Type

export const DashCategory = Schema.Struct({ id: Schema.String, name: Schema.String, hue: Hue })
export type DashCategory = typeof DashCategory.Type

export const Group = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  rule: Schema.String,
  hue: Hue,
  members: Schema.Array(Schema.String)
})
export type Group = typeof Group.Type

export const Data = Schema.Struct({
  habits: Schema.Array(DashHabit),
  categories: Schema.Array(DashCategory),
  groups: Schema.Array(Group),
  steps: Schema.Array(Schema.Finite),
  weekLabels: Schema.Array(Schema.String),
  elapsedInWeek: Schema.Finite,
  dateLabel: Schema.String
})
export type Data = typeof Data.Type

export type View = { readonly look: Look; readonly weeks: Weeks; readonly data: Data }

export const slotLabels: { readonly [slot in Slot]: string } = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  anytime: "Any time"
}

export const days = (view: View) => visibleDays(view.weeks, view.data.elapsedInWeek)

export const scoreOf = (values: ReadonlyArray<number>, count: number) => percent(lastDays(values, count))

export const previousScore = (values: ReadonlyArray<number>, count: number) =>
  percent(lastDays(beforeLast(values, count), count))

export const doHabits = (data: Data) => data.habits.filter((habit) => habit.kind === "do")

export const overall = (data: Data) => columnAverage(doHabits(data).map((habit) => habit.values))

export const categoryValues = (data: Data, id: string) =>
  columnAverage(
    doHabits(data)
      .filter((habit) => habit.category === id)
      .map((habit) => habit.values)
  )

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
