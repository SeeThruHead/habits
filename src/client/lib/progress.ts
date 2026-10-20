import type { Day } from "../../kernel/Day.ts"
import * as History from "../../domains/progress/History.ts"
import type { HabitDay } from "../../domains/progress/History.ts"
import type { Rules } from "../../domains/progress/Rules.ts"
import * as Score from "../../domains/progress/Score.ts"
import * as Summary from "../../domains/progress/Summary.ts"
import * as Week from "../../domains/progress/Week.ts"

export type DayScore = Score.Score

export type Counts = { readonly today: Day; readonly from: Day; readonly counts: ReadonlyArray<HabitDay> }

export type HabitProgress = {
  readonly done: boolean
  readonly due: boolean
  readonly asked: boolean
  readonly makeUpFor: Day | null
  readonly count: number
  readonly streak: number
  readonly doneThisWeek: number
  readonly values: ReadonlyArray<DayScore>
  readonly dailyCounts: ReadonlyArray<number>
}

export const historyOf = (counts: Counts): History.History =>
  History.make({ today: counts.today, from: counts.from, rows: counts.counts })

export const days = History.days

export const elapsedInWeek = Week.elapsed

export const of = (rules: Rules, history: History.History): HabitProgress => {
  const summary = Summary.of(rules, history)

  return {
    done: Summary.isDoneToday(summary),
    due: Summary.isDue(summary),
    asked: Summary.isAskedToday(summary),
    makeUpFor: summary.today._tag === "MakeUp" ? summary.today.for : null,
    count: summary.count,
    streak: summary.streak,
    doneThisWeek: summary.doneThisWeek,
    values: summary.values,
    dailyCounts: summary.dailyCounts
  }
}

export const combined = Score.combine

export const windowScore = Score.window

export const recentDays = Score.recentDays

export const previousWindowScore = Score.previousWindow

export const weeklyScores = Score.weekly

export const trackedDays = Score.trackedDays

export const fullDays = Score.fullDays

export const scoreText = (score: number | null): string => (score === null ? "–" : String(score))

export const progressFor = (counts: Counts): ((rules: Rules) => HabitProgress) => {
  const history = historyOf(counts)

  return (rules) => of(rules, history)
}
