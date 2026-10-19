import { addDays, daysBetween, weekStart } from "../../kernel/Day.ts"
import type { Day } from "../../kernel/Day.ts"
import * as History from "./History.ts"
import { isMet } from "./Rules.ts"
import type { Rules } from "./Rules.ts"

export const daysUpTo = (day: Day): ReadonlyArray<Day> =>
  Array.from({ length: daysBetween(weekStart(day), day) + 1 }, (_, offset) => addDays(weekStart(day), offset))

export const elapsed = (day: Day): number => daysBetween(weekStart(day), day) + 1

const doneOn = (rules: Rules, history: History.History, day: Day): boolean =>
  isMet(rules, History.countOn(history, rules.id, day))

export const doneThisWeek = (rules: Rules, history: History.History): number =>
  daysUpTo(history.today).filter((day) => doneOn(rules, history, day)).length

export const isRestingOn = (rules: Rules, history: History.History, day: Day): boolean => {
  if (rules.restDays === 0) return false
  if (doneOn(rules, history, day)) return false

  return Array.from({ length: rules.restDays }, (_, gap) => addDays(day, -(gap + 1))).some((before) =>
    doneOn(rules, history, before)
  )
}

export const isResting = (rules: Rules, history: History.History): boolean => isRestingOn(rules, history, history.today)
