import { HabitId } from "../../kernel/Ids.ts"
import { Schema } from "effect"
import { Category } from "./Category.ts"
import { Habit } from "./Habit.ts"

export const Change = Schema.Union([
  Schema.TaggedStruct("CategoryCreated", { category: Category }),
  Schema.TaggedStruct("CategoryUpdated", { category: Category }),
  Schema.TaggedStruct("HabitCreated", { habit: Habit }),
  Schema.TaggedStruct("HabitUpdated", { habit: Habit }),
  Schema.TaggedStruct("HabitArchived", { habitId: HabitId })
])

export type Change = typeof Change.Type
