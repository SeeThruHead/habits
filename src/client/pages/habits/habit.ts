import { Schema } from "effect"
import { Hue } from "../../theme/themes.ts"

export const Slot = Schema.Literals(["morning", "afternoon", "evening", "anytime"])
export type Slot = typeof Slot.Type

export const Kind = Schema.Literals(["do", "avoid"])
export type Kind = typeof Kind.Type

export const Measure = Schema.Literals(["check", "count", "health"])
export type Measure = typeof Measure.Type

export const Category = Schema.Struct({ id: Schema.String, name: Schema.String, hue: Hue })
export type Category = typeof Category.Type

export const Habit = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  category: Schema.String,
  hue: Hue,
  kind: Kind,
  measure: Measure,
  target: Schema.Finite,
  unit: Schema.String,
  perWeek: Schema.Finite,
  restDays: Schema.Finite,
  slot: Slot,
  weight: Schema.Finite,
  streak: Schema.Boolean,
  rate: Schema.Finite
})
export type Habit = typeof Habit.Type

export const slotLabels: { readonly [slot in Slot]: string } = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  anytime: "Any time"
}

const often = (habit: Habit): string => (habit.perWeek === 7 ? "Every day" : `${habit.perWeek}× a week`)

const amount = (habit: Habit): string => {
  if (habit.kind === "avoid") return "Avoid"
  if (habit.measure === "health") return `${habit.target.toLocaleString("en-CA")} ${habit.unit} from Health`
  if (habit.measure === "count") return `${habit.target} ${habit.unit}`

  return ""
}

export const summary = (habit: Habit): string =>
  [amount(habit), habit.kind === "avoid" ? "" : often(habit), habit.restDays > 0 ? `${habit.restDays} rest day` : ""]
    .filter((part) => part !== "")
    .join(" · ")
