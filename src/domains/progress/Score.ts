import type { Day } from "../../kernel/Day.ts"
import { beforeLast, chunk, lastDays } from "../../kernel/Series.ts"
import type * as History from "./History.ts"
import { judge } from "./Judgement.ts"
import type { Judgement } from "./Judgement.ts"
import type { Rules } from "./Rules.ts"

export type Score = number | null

export type Lane = { readonly weight: number; readonly values: ReadonlyArray<Score> }

const tracked = (values: ReadonlyArray<Score>): ReadonlyArray<number> =>
  values.flatMap((value) => (value === null ? [] : [value]))

const fixed: { readonly [tag in Exclude<Judgement["_tag"], "Partial">]: Score } = {
  Untracked: null,
  Done: 1,
  Missed: 0,
  Off: null,
  MakeUp: null,
  MadeUp: null,
  Extra: null,
  Clean: 1,
  Slipped: 0
}

export const ofJudgement = (judgement: Judgement): Score =>
  judgement._tag === "Partial" ? judgement.fraction : fixed[judgement._tag]

export const ofDay = (rules: Rules, history: History.History, day: Day): Score =>
  ofJudgement(judge(rules, history, day))

export const series = (rules: Rules, history: History.History, days: ReadonlyArray<Day>): ReadonlyArray<Score> =>
  days.map((day) => ofDay(rules, history, day))

export const mean = (values: ReadonlyArray<Score>): Score => {
  const known = tracked(values)

  return known.length === 0 ? null : known.reduce((sum, value) => sum + value, 0) / known.length
}

const weightedMean = (entries: ReadonlyArray<{ readonly weight: number; readonly value: Score }>): Score => {
  const known = entries.flatMap((entry) => (entry.value === null ? [] : [{ weight: entry.weight, value: entry.value }]))
  const weight = known.reduce((sum, entry) => sum + entry.weight, 0)

  return weight === 0 ? null : known.reduce((sum, entry) => sum + entry.value * entry.weight, 0) / weight
}

export const combine = (lanes: ReadonlyArray<Lane>): ReadonlyArray<Score> =>
  (lanes[0]?.values ?? []).map((_, day) =>
    weightedMean(lanes.map((lane) => ({ weight: lane.weight, value: lane.values[day] ?? null })))
  )

export const percent = (values: ReadonlyArray<Score>): number | null => {
  const average = mean(values)

  return average === null ? null : Math.round(average * 100)
}

export const window = (values: ReadonlyArray<Score>, days: number): number | null => percent(lastDays(values, days))

export const previousWindow = (values: ReadonlyArray<Score>, days: number): number | null =>
  window(beforeLast(values, days), days)

export const weekly = (values: ReadonlyArray<Score>): ReadonlyArray<Score> => chunk(values, 7).map(mean)

export const trackedDays = (values: ReadonlyArray<Score>): number => tracked(values).length

export const fullDays = (values: ReadonlyArray<Score>): number => tracked(values).filter((value) => value >= 1).length
