import { Schema } from "effect"
import { Category, CategoryName, CategoryNotFound } from "../../domains/catalogue/Category.ts"
import { Habit, HabitKind, HabitName, HabitNotFound, HabitOptions } from "../../domains/catalogue/Habit.ts"
import { Hue } from "../../domains/catalogue/Hue.ts"
import * as Action from "../../framework/Action.ts"
import { CategoryId, HabitId } from "../../kernel/Ids.ts"

export const Catalogue = Schema.Struct({ categories: Schema.Array(Category), habits: Schema.Array(Habit) })
export type Catalogue = typeof Catalogue.Type

export const CreateCategory = Action.command("CreateCategory", {
  description: "Create a category that habits live under, such as Fitness, Cleaning or Reading, with a colour.",
  input: { name: CategoryName, hue: Hue },
  success: Category,
  error: Schema.Never
})

export const UpdateCategory = Action.command("UpdateCategory", {
  description: "Rename a category or change its colour.",
  input: { categoryId: CategoryId, name: CategoryName, hue: Hue },
  success: Category,
  error: CategoryNotFound
})

export const CreateHabit = Action.command("CreateHabit", {
  description:
    "Create a habit in a category. kind is do (build it) or avoid (count slips). measure is check (tap once), count (tap up to target with a unit) or health (filled from Apple Health). perWeek 1 to 7: below 7 the habit is asked for on that many days each week, picked at random and spaced by restDays (0 to 3), and only shows on those days. makeUp (default true) lets a missed day be made up later the same week; without it a missed day is a miss. slot is the time of day, weight 1 to 5 counts toward the score, streak keeps a streak and limits backfill to one day. Colour defaults to the category's.",
  input: { categoryId: CategoryId, name: HabitName, kind: HabitKind, ...HabitOptions.fields },
  success: Habit,
  error: CategoryNotFound
})

export const UpdateHabit = Action.command("UpdateHabit", {
  description: "Change any part of a habit. Only the fields given change.",
  input: {
    habitId: HabitId,
    categoryId: Schema.optionalKey(CategoryId),
    name: Schema.optionalKey(HabitName),
    kind: Schema.optionalKey(HabitKind),
    ...HabitOptions.fields
  },
  success: Habit,
  error: Schema.Union([HabitNotFound, CategoryNotFound])
})

export const ArchiveHabit = Action.command("ArchiveHabit", {
  description: "Archive a habit. Its history is kept but it no longer shows up.",
  input: { habitId: HabitId },
  success: Schema.Void,
  error: HabitNotFound
})

export const ListHabits = Action.query("ListHabits", {
  description: "List categories and habits. Archived habits are left out unless includeArchived is true.",
  input: { includeArchived: Schema.optionalKey(Schema.Boolean) },
  success: Catalogue,
  error: Schema.Never
})
