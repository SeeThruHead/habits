import { addDays, daysBetween } from "../../kernel/Day.ts"
import type { Day } from "../../kernel/Day.ts"
import { judge } from "./Judgement.ts"
import type { History } from "./History.ts"
import type { Rules } from "./Rules.ts"

const holds = (rules: Rules, history: History, day: Day): boolean => {
  const judgement = judge(rules, history, day)._tag

  return judgement === "Done" || judgement === "Clean"
}

const startOf = (rules: Rules, history: History): Day => {
  if (rules.kind === "avoid") return history.today

  return holds(rules, history, history.today) ? history.today : addDays(history.today, -1)
}

const earliest = (rules: Rules, history: History): Day =>
  rules.trackedSince > history.from ? rules.trackedSince : history.from

export const of = (rules: Rules, history: History): number => {
  const start = startOf(rules, history)
  const span = Math.max(0, daysBetween(earliest(rules, history), start) + 1)
  const broken = Array.from({ length: span }, (_, back) => addDays(start, -back)).findIndex(
    (day) => !holds(rules, history, day)
  )

  return broken === -1 ? span : broken
}
