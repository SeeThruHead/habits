import type { Day } from "../../kernel/Day.ts"
import type { HabitId } from "../../kernel/Ids.ts"

export type Rules = {
  readonly id: HabitId
  readonly kind: "do" | "avoid"
  readonly target: number
  readonly perWeek: number
  readonly restDays: number
  readonly makeUp: boolean
  readonly trackedSince: Day
}

export const isTracked = (rules: Rules, day: Day): boolean => day >= rules.trackedSince

export const isMet = (rules: Rules, count: number): boolean => rules.kind === "do" && count >= rules.target
