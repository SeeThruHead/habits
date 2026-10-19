import { Schema } from "effect"
import { CategoryId, HabitId } from "../../kernel/Ids.ts"

const Name = Schema.String.check(Schema.isTrimmed(), Schema.isNonEmpty(), Schema.isMaxLength(80))

export const CategoryName = Name.pipe(Schema.brand("CategoryName"))
export type CategoryName = typeof CategoryName.Type

export const HabitName = Name.pipe(Schema.brand("HabitName"))
export type HabitName = typeof HabitName.Type

export const Hue = Schema.Literals(["sage", "clay", "sky", "plum", "sand", "rose"])
export type Hue = typeof Hue.Type

export const HabitKind = Schema.Literals(["do", "avoid"])
export type HabitKind = typeof HabitKind.Type

export const Measure = Schema.Literals(["check", "count", "health"])
export type Measure = typeof Measure.Type

export const Slot = Schema.Literals(["morning", "afternoon", "evening", "anytime"])
export type Slot = typeof Slot.Type

export const Target = Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 100000 })).pipe(Schema.brand("Target"))
export type Target = typeof Target.Type

export const Unit = Schema.String.check(Schema.isTrimmed(), Schema.isMaxLength(24)).pipe(Schema.brand("Unit"))
export type Unit = typeof Unit.Type

export const PerWeek = Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 7 })).pipe(Schema.brand("PerWeek"))
export type PerWeek = typeof PerWeek.Type

export const RestDays = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 3 })).pipe(Schema.brand("RestDays"))
export type RestDays = typeof RestDays.Type

export const Weight = Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 5 })).pipe(Schema.brand("Weight"))
export type Weight = typeof Weight.Type

export const CategoryFields = Schema.Struct({ name: CategoryName, hue: Hue })
export type CategoryFields = typeof CategoryFields.Type

export const Category = Schema.Struct({ id: CategoryId, ...CategoryFields.fields })
export type Category = typeof Category.Type

export const HabitConfig = Schema.Struct({
  categoryId: CategoryId,
  name: HabitName,
  kind: HabitKind,
  measure: Measure,
  target: Target,
  unit: Unit,
  perWeek: PerWeek,
  restDays: RestDays,
  slot: Slot,
  weight: Weight,
  streak: Schema.Boolean,
  hue: Hue
})
export type HabitConfig = typeof HabitConfig.Type

export const Habit = Schema.Struct({ id: HabitId, ...HabitConfig.fields, archived: Schema.Boolean })
export type Habit = typeof Habit.Type

export const Change = Schema.Union([
  Schema.TaggedStruct("CategoryCreated", { category: Category }),
  Schema.TaggedStruct("CategoryUpdated", { category: Category }),
  Schema.TaggedStruct("HabitCreated", { habit: Habit }),
  Schema.TaggedStruct("HabitUpdated", { habit: Habit }),
  Schema.TaggedStruct("HabitArchived", { habitId: HabitId })
])
export type Change = typeof Change.Type

export class CategoryNotFound extends Schema.TaggedError<CategoryNotFound, { readonly brand: unique symbol }>()(
  "CategoryNotFound",
  { categoryId: CategoryId }
) {
  override get message() {
    return "That category doesn't exist"
  }
}

export class HabitNotFound extends Schema.TaggedError<HabitNotFound, { readonly brand: unique symbol }>()(
  "HabitNotFound",
  { habitId: HabitId }
) {
  override get message() {
    return "That habit doesn't exist or was archived"
  }
}

export const HabitOptions = Schema.Struct({
  measure: Schema.optionalKey(Measure),
  target: Schema.optionalKey(Target),
  unit: Schema.optionalKey(Unit),
  perWeek: Schema.optionalKey(PerWeek),
  restDays: Schema.optionalKey(RestDays),
  slot: Schema.optionalKey(Slot),
  weight: Schema.optionalKey(Weight),
  streak: Schema.optionalKey(Schema.Boolean),
  hue: Schema.optionalKey(Hue)
})
export type HabitOptions = typeof HabitOptions.Type

export const withDefaults = (
  base: { readonly categoryId: CategoryId; readonly name: HabitName; readonly kind: HabitKind; readonly hue: Hue },
  options: HabitOptions
): HabitConfig => ({
  measure: "check",
  target: Target.make(1),
  unit: Unit.make(""),
  perWeek: PerWeek.make(7),
  restDays: RestDays.make(0),
  slot: "anytime",
  weight: Weight.make(1),
  streak: false,
  ...base,
  ...options
})

export const configOf = (habit: Habit): HabitConfig => ({
  categoryId: habit.categoryId,
  name: habit.name,
  kind: habit.kind,
  measure: habit.measure,
  target: habit.target,
  unit: habit.unit,
  perWeek: habit.perWeek,
  restDays: habit.restDays,
  slot: habit.slot,
  weight: habit.weight,
  streak: habit.streak,
  hue: habit.hue
})

export const dailyLimit = (habit: Habit): number => (habit.kind === "avoid" ? 1 : habit.target)
