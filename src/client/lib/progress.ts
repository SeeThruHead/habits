import type { Day } from "../../kernel/Day.ts"
import * as History from "../../domains/progress/History.ts"
import type { HabitDay } from "../../domains/progress/History.ts"
import { judge } from "../../domains/progress/Judgement.ts"
import type { Rules } from "../../domains/progress/Rules.ts"
import * as Score from "../../domains/progress/Score.ts"
import * as Streak from "../../domains/progress/Streak.ts"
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

const dueToday = (tag: string): boolean =>
  tag !== "Untracked" && tag !== "Resting" && tag !== "Clean" && tag !== "Slipped"

export const of = (rules: Rules, history: History.History): HabitProgress => {
  const today = judge(rules, history, history.today)._tag
  const all = History.days(history)

  return {
    done: today === "Done",
    due: dueToday(today),
    resting: today === "Resting",
    count: History.countOn(history, rules.id, history.today),
    streak: Streak.of(rules, history),
    doneThisWeek: Week.doneThisWeek(rules, history),
    values: Score.series(rules, history, all),
    slips: all.map((day) => History.countOn(history, rules.id, day))
  }
}

export const combined = Score.combine

export const windowScore = Score.window

export const previousWindowScore = Score.previousWindow

export const weeklyScores = Score.weekly

export const trackedDays = Score.trackedDays

export const fullDays = Score.fullDays

export const scoreText = (score: number | null): string => (score === null ? "–" : String(score))
