import { Day } from "../../kernel/Day.ts"
import { HabitId } from "../../kernel/Ids.ts"
import { Schema } from "effect"

export const Count = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)).pipe(Schema.brand("Count"))

export type Count = typeof Count.Type

export const DayCount = Schema.Struct({ habitId: HabitId, day: Day, count: Count })

export type DayCount = typeof DayCount.Type
