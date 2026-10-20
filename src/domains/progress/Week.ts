import { addDays, daysBetween, weekStart } from "../../kernel/Day.ts"
import type { Day } from "../../kernel/Day.ts"
import * as History from "./History.ts"
import { isMet } from "./Rules.ts"
import type { Rules } from "./Rules.ts"

export const daysUpTo = (day: Day): ReadonlyArray<Day> =>
  Array.from({ length: daysBetween(weekStart(day), day) + 1 }, (_, offset) => addDays(weekStart(day), offset))

export const elapsed = (day: Day): number => daysBetween(weekStart(day), day) + 1

export const doneThisWeek = (rules: Rules, history: History.History): number =>
  daysUpTo(history.today).filter((day) => isMet(rules, History.countOn(history, rules.id, day))).length
