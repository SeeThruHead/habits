import { Schema } from "effect"
import { Day } from "../../kernel/Day.ts"
import { HabitId } from "../../kernel/Ids.ts"

export const Count = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)).pipe(Schema.brand("Count"))

export type Count = typeof Count.Type

export const DayCount = Schema.Struct({ habitId: HabitId, day: Day, count: Count })

export type DayCount = typeof DayCount.Type

const isFor = (row: DayCount, habitId: HabitId, day: Day): boolean => row.habitId === habitId && row.day === day

export const countOn = (rows: ReadonlyArray<DayCount>, habitId: HabitId, day: Day): number =>
  rows.find((row) => isFor(row, habitId, day))?.count ?? 0

export const adjust = (
  rows: ReadonlyArray<DayCount>,
  habitId: HabitId,
  day: Day,
  change: number
): ReadonlyArray<DayCount> => {
  const next = Math.max(0, countOn(rows, habitId, day) + change)
  const others = rows.filter((row) => !isFor(row, habitId, day))

  return next === 0 ? others : [...others, { habitId, day, count: Count.make(next) }]
}
