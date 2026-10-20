import { addDays, daysBetween } from "../../kernel/Day.ts"
import type { Day } from "../../kernel/Day.ts"
import { judgeDays } from "./Judgement.ts"
import type { Judgement } from "./Judgement.ts"
import type { History } from "./History.ts"
import type { Rules } from "./Rules.ts"

type Verdict = "holds" | "passes" | "breaks"

const holding = new Set(["Done", "Clean"])

const failing = new Set(["Missed", "Partial", "Slipped", "Untracked"])

const verdict = (rules: Rules, judgement: Judgement, isToday: boolean): Verdict => {
  const tag = judgement._tag
  if (holding.has(tag)) return "holds"
  if (!failing.has(tag)) return "passes"

  return isToday && rules.kind === "do" ? "passes" : "breaks"
}

const earliest = (rules: Rules, history: History): Day =>
  rules.trackedSince > history.from ? rules.trackedSince : history.from

export const of = (rules: Rules, history: History): number => {
  const span = Math.max(0, daysBetween(earliest(rules, history), history.today) + 1)
  const days = Array.from({ length: span }, (_, back) => addDays(history.today, -back))
  const verdicts = judgeDays(rules, history, days).map((judgement, index) => verdict(rules, judgement, index === 0))
  const broken = verdicts.indexOf("breaks")

  return (broken === -1 ? verdicts : verdicts.slice(0, broken)).filter((each) => each === "holds").length
}
