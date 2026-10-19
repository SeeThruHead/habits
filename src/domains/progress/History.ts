import { addDays, daysBetween } from "../../kernel/Day.ts"
import type { Day } from "../../kernel/Day.ts"
import type { HabitId } from "../../kernel/Ids.ts"

export type HabitDay = { readonly habitId: HabitId; readonly day: Day; readonly count: number }

export type History = { readonly today: Day; readonly from: Day; readonly counts: ReadonlyMap<string, number> }

const key = (habitId: HabitId, day: Day) => `${habitId}|${day}`

export const make = (options: {
  readonly today: Day
  readonly from: Day
  readonly rows: ReadonlyArray<HabitDay>
}): History => ({
  today: options.today,
  from: options.from,
  counts: new Map(options.rows.map((row) => [key(row.habitId, row.day), row.count]))
})

export const countOn = (history: History, habitId: HabitId, day: Day): number =>
  history.counts.get(key(habitId, day)) ?? 0

export const days = (history: History): ReadonlyArray<Day> =>
  Array.from({ length: daysBetween(history.from, history.today) + 1 }, (_, offset) => addDays(history.from, offset))
