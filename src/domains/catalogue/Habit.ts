import { Equal, Option, Schema, Struct } from "effect"
import { Day } from "../../kernel/Day.ts"
import { CategoryId, HabitId } from "../../kernel/Ids.ts"
import { Name } from "./Name.ts"
import { Hue } from "./Hue.ts"

export const HabitName = Name.pipe(Schema.brand("HabitName"))

export type HabitName = typeof HabitName.Type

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
  makeUp: Schema.Boolean,
  hue: Hue,
  trackedSince: Day
})

export type HabitConfig = typeof HabitConfig.Type

export const Habit = Schema.Struct({ id: HabitId, ...HabitConfig.fields, archived: Schema.Boolean })

export type Habit = typeof Habit.Type

export class HabitNotFound extends Schema.TaggedError<HabitNotFound, { readonly brand: unique symbol }>()(
  "HabitNotFound",
  { habitId: HabitId }
) {
  override get message() {
    return "That habit doesn't exist or was archived"
  }
}

export const HabitPatch = HabitConfig.mapFields(Struct.map(Schema.optionalKey))

export type HabitPatch = typeof HabitPatch.Type

export const HabitOptions = HabitPatch.mapFields(Struct.omit(["categoryId", "name", "kind"]))

export type HabitOptions = typeof HabitOptions.Type

export const withDefaults = (
  base: {
    readonly categoryId: CategoryId
    readonly name: HabitName
    readonly kind: HabitKind
    readonly hue: Hue
    readonly trackedSince: Day
  },
  options: HabitOptions
): HabitConfig => ({
  measure: "check",
  target: Target.make(1),
  unit: Unit.make(""),
  perWeek: PerWeek.make(7),
  restDays: RestDays.make(0),
  slot: "anytime",
  weight: Weight.make(1),
  streak: base.kind === "avoid",
  makeUp: true,
  ...base,
  ...options
})

const configKeys = Struct.keys(HabitConfig.fields)

export const configOf = (habit: Habit): HabitConfig => Struct.pick(habit, configKeys)

export const changes = (before: HabitConfig, after: HabitConfig): HabitPatch =>
  Object.fromEntries(configKeys.flatMap((key) => (Equal.equals(before[key], after[key]) ? [] : [[key, after[key]]])))

export const applyPatch = (habit: Habit, patch: HabitPatch): Habit => ({ ...habit, ...patch })

export const isEmptyPatch = (patch: HabitPatch): boolean => Struct.keys(patch).length === 0

export const dailyLimit = (habit: Habit): number => (habit.kind === "avoid" ? 1 : habit.target)

export const covering = (habit: Habit, day: Day): Option.Option<Habit> =>
  day < habit.trackedSince ? Option.some({ ...habit, trackedSince: day }) : Option.none()
