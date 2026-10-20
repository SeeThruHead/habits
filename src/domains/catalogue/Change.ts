import { Schema } from "effect"
import { Day } from "../../kernel/Day.ts"
import { HabitId } from "../../kernel/Ids.ts"
import { Category } from "./Category.ts"
import { Habit } from "./Habit.ts"

const AuditedHabit = Schema.Struct({
  ...Habit.fields,
  trackedSince: Schema.optionalKey(Day),
  makeUp: Schema.optionalKey(Schema.Boolean)
})

export const Change = Schema.Union([
  Schema.TaggedStruct("CategoryCreated", { category: Category }),
  Schema.TaggedStruct("CategoryUpdated", { category: Category }),
  Schema.TaggedStruct("HabitCreated", { habit: AuditedHabit }),
  Schema.TaggedStruct("HabitUpdated", { habit: AuditedHabit }),
  Schema.TaggedStruct("HabitArchived", { habitId: HabitId })
])

export type Change = typeof Change.Type
