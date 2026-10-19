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
  readonly resting: boolean
  readonly count: number
  readonly streak: number
  readonly doneThisWeek: number
  readonly values: ReadonlyArray<DayScore>
  readonly slips: ReadonlyArray<number>
}

export const historyOf = (counts: Counts): History.History =>
  History.make({ today: counts.today, from: counts.from, rows: counts.counts })

export const days = History.days

export const elapsedInWeek = Week.elapsed

export const of = (rules: Rules, history: History.History): HabitProgress => {
  const summary = Summary.of(rules, history)

  return {
    done: summary.today._tag === "Done",
    due: Summary.isDue(summary),
    resting: summary.today._tag === "Resting",
    count: summary.count,
    streak: summary.streak,
    doneThisWeek: summary.doneThisWeek,
    values: summary.values,
    slips: summary.slips
  }
}

export const combined = Score.combine

export const windowScore = Score.window

export const previousWindowScore = Score.previousWindow

export const weeklyScores = Score.weekly

export const trackedDays = Score.trackedDays

export const fullDays = Score.fullDays

export const scoreText = (score: number | null): string => (score === null ? "–" : String(score))
