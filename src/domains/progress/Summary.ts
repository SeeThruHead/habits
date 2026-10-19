import * as History from "./History.ts"
import { judge } from "./Judgement.ts"
import type { Judgement } from "./Judgement.ts"
import type { Rules } from "./Rules.ts"
import * as Score from "./Score.ts"
import * as Streak from "./Streak.ts"
import * as Week from "./Week.ts"

export type Summary = {
  readonly today: Judgement
  readonly count: number
  readonly streak: number
  readonly doneThisWeek: number
  readonly values: ReadonlyArray<Score.Score>
  readonly slips: ReadonlyArray<number>
}

export const of = (rules: Rules, history: History.History): Summary => {
  const days = History.days(history)

  return {
    today: judge(rules, history, history.today),
    count: History.countOn(history, rules.id, history.today),
    streak: Streak.of(rules, history),
    doneThisWeek: Week.doneThisWeek(rules, history),
    values: Score.series(rules, history, days),
    slips: days.map((day) => History.countOn(history, rules.id, day))
  }
}

const due = new Set<Judgement["_tag"]>(["Done", "Partial", "Missed"])

export const isDue = (summary: Summary): boolean => due.has(summary.today._tag)
