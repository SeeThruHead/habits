import { addDays, daysBetween } from "../../kernel/Day.ts"
import type { Day } from "../../kernel/Day.ts"
import { judge } from "./Judgement.ts"
import type { History } from "./History.ts"
import type { Rules } from "./Rules.ts"

type Verdict = "holds" | "passes" | "breaks"

const holding = new Set(["Done", "Clean"])

const failing = new Set(["Missed", "Partial", "Slipped", "Untracked"])

const verdict = (rules: Rules, history: History, day: Day): Verdict => {
  const tag = judge(rules, history, day)._tag
  if (holding.has(tag)) return "holds"
  if (!failing.has(tag)) return "passes"

  return day === history.today && rules.kind === "do" ? "passes" : "breaks"
}

const earliest = (rules: Rules, history: History): Day =>
  rules.trackedSince > history.from ? rules.trackedSince : history.from

export const of = (rules: Rules, history: History): number => {
  const span = Math.max(0, daysBetween(earliest(rules, history), history.today) + 1)
  const verdicts = Array.from({ length: span }, (_, back) => verdict(rules, history, addDays(history.today, -back)))
  const broken = verdicts.indexOf("breaks")

  return (broken === -1 ? verdicts : verdicts.slice(0, broken)).filter((each) => each === "holds").length
}
