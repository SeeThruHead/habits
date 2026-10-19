import type { Habit, Slot } from "../../../domains/catalogue/Habit.ts"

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

const rest = (habit: Habit): string => {
  if (habit.restDays === 0) return ""

  return habit.restDays === 1 ? "1 rest day" : `${habit.restDays} rest days`
}

export const summary = (habit: Habit): string =>
  [amount(habit), habit.kind === "avoid" ? "" : often(habit), rest(habit)].filter((part) => part !== "").join(" · ")
