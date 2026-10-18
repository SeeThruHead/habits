import { Schema } from "effect";
import {
  Category,
  CategoryName,
  CategoryNotFound,
  Color,
  Habit,
  HabitKind,
  HabitName,
} from "../../domains/catalogue/model.ts";
import * as Action from "../../framework/Action.ts";
import { CategoryId } from "../../kernel/Ids.ts";

export const CreateCategory = Action.command("CreateCategory", {
  description: "Create a category that habits live under, such as Fitness, Cleaning or Reading.",
  input: { name: CategoryName, color: Color },
  success: Category,
  error: Schema.Never,
});

export const CreateHabit = Action.command("CreateHabit", {
  description: "Create a habit in a category. The colour defaults to the category's colour.",
  input: {
    categoryId: CategoryId,
    name: HabitName,
    kind: HabitKind,
    color: Schema.optionalKey(Color),
  },
  success: Habit,
  error: CategoryNotFound,
});

export const ListHabits = Action.query("ListHabits", {
  description: "List habits. Archived habits are left out unless includeArchived is true.",
  input: { includeArchived: Schema.optionalKey(Schema.Boolean) },
  success: Schema.Array(Habit),
  error: Schema.Never,
});
