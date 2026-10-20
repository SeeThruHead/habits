import type { Slot } from "../../domains/catalogue/Habit.ts"

export const slotLabels: { readonly [slot in Slot]: string } = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  anytime: "Any time"
}
