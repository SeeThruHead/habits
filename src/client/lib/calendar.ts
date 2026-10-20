import type { Day } from "../../kernel/Day.ts"
import { weekLabels } from "./derive.ts"
import * as Progress from "./progress.ts"

export const calendar = (today: Day) => ({
  weekLabels: weekLabels(today, 26),
  elapsedInWeek: Progress.elapsedInWeek(today)
})
