import { Schema } from "effect";
import { CategoryId, HabitId } from "../../kernel/Ids.ts";

export const Color = Schema.String.check(Schema.isPattern(/^#[0-9a-f]{6}$/)).pipe(
  Schema.brand("Color"),
);
export type Color = typeof Color.Type;

const Name = Schema.String.check(Schema.isTrimmed(), Schema.isNonEmpty(), Schema.isMaxLength(80));

export const CategoryName = Name.pipe(Schema.brand("CategoryName"));
export type CategoryName = typeof CategoryName.Type;

export const HabitName = Name.pipe(Schema.brand("HabitName"));
export type HabitName = typeof HabitName.Type;

export const HabitKind = Schema.Literals(["do", "avoid"]);
export type HabitKind = typeof HabitKind.Type;

export const Category = Schema.Struct({
  id: CategoryId,
  name: CategoryName,
  color: Color,
});
export type Category = typeof Category.Type;

export const Habit = Schema.Struct({
  id: HabitId,
  categoryId: CategoryId,
  name: HabitName,
  kind: HabitKind,
  color: Color,
});
export type Habit = typeof Habit.Type;

export const Change = Schema.Union([
  Schema.TaggedStruct("CategoryCreated", { category: Category }),
  Schema.TaggedStruct("HabitCreated", { habit: Habit }),
]);
export type Change = typeof Change.Type;

export class CategoryNotFound extends Schema.TaggedError<
  CategoryNotFound,
  { readonly brand: unique symbol }
>()("CategoryNotFound", {
  categoryId: CategoryId,
}) {}

export class HabitNotFound extends Schema.TaggedError<
  HabitNotFound,
  { readonly brand: unique symbol }
>()("HabitNotFound", {
  habitId: HabitId,
}) {}
