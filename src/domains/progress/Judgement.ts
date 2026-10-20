import { addDays, weekStart } from "../../kernel/Day.ts"
import type { Day } from "../../kernel/Day.ts"
import * as History from "./History.ts"
import * as Plan from "./Plan.ts"
import { isMet, isTracked } from "./Rules.ts"
import type { Rules } from "./Rules.ts"

export type Judgement =
  | { readonly _tag: "Untracked" }
  | { readonly _tag: "Done" }
  | { readonly _tag: "Partial"; readonly fraction: number }
  | { readonly _tag: "Missed" }
  | { readonly _tag: "Off" }
  | { readonly _tag: "MakeUp"; readonly for: Day }
  | { readonly _tag: "MadeUp" }
  | { readonly _tag: "Extra" }
  | { readonly _tag: "Clean" }
  | { readonly _tag: "Slipped"; readonly slips: number }

type Week = {
  readonly rules: Rules
  readonly history: History.History
  readonly plan: ReadonlyArray<Day>
}

type Ledger = {
  readonly credit: number
  readonly owed: ReadonlyArray<Day>
  readonly judged: ReadonlyMap<Day, Judgement>
}

const off: Judgement = { _tag: "Off" }

const opened: Ledger = { credit: 0, owed: [], judged: new Map() }

const record = (ledger: Ledger, day: Day, judgement: Judgement): Ledger => ({
  ...ledger,
  judged: new Map([...ledger.judged, [day, judgement]])
})

const short = (week: Week, count: number): Judgement =>
  count > 0 ? { _tag: "Partial", fraction: count / week.rules.target } : { _tag: "Missed" }

const owes = (week: Week, day: Day): boolean => week.rules.makeUp && day < week.history.today

const onAsked = (week: Week, ledger: Ledger, day: Day, count: number): Ledger => {
  if (isMet(week.rules, count)) return record(ledger, day, { _tag: "Done" })
  if (ledger.credit > 0) return { ...record(ledger, day, off), credit: ledger.credit - 1 }
  const judged = record(ledger, day, short(week, count))

  return owes(week, day) ? { ...judged, owed: [...ledger.owed, day] } : judged
}

const laterSessions = (week: Week, day: Day): number => week.plan.filter((asked) => asked > day).length

const onFreeDone = (week: Week, ledger: Ledger, day: Day): Ledger => {
  const [first, ...rest] = ledger.owed
  if (first !== undefined)
    return { ...record(record(ledger, first, { _tag: "MadeUp" }), day, { _tag: "Done" }), owed: rest }
  if (ledger.credit < laterSessions(week, day))
    return { ...record(ledger, day, { _tag: "Done" }), credit: ledger.credit + 1 }

  return record(ledger, day, { _tag: "Extra" })
}

const owing = (week: Week, ledger: Ledger, day: Day): Judgement => {
  const first = ledger.owed[0]
  if (first === undefined) return off

  return day === week.history.today ? { _tag: "MakeUp", for: first } : off
}

const onFree = (week: Week, ledger: Ledger, day: Day, count: number): Ledger =>
  isMet(week.rules, count) ? onFreeDone(week, ledger, day) : record(ledger, day, owing(week, ledger, day))

const step = (week: Week, ledger: Ledger, day: Day): Ledger => {
  if (!isTracked(week.rules, day)) return record(ledger, day, { _tag: "Untracked" })
  const count = History.countOn(week.history, week.rules.id, day)

  return week.plan.includes(day) ? onAsked(week, ledger, day, count) : onFree(week, ledger, day, count)
}

const weekOf = (rules: Rules, history: History.History, plan: ReadonlyArray<Day>, start: Day) => {
  const week = { rules, history, plan }
  const days = Array.from({ length: 7 }, (_, offset) => addDays(start, offset)).filter((each) => each <= history.today)

  return [...days.reduce((ledger, each) => step(week, ledger, each), opened).judged]
}

const avoided = (count: number): Judgement => (count === 0 ? { _tag: "Clean" } : { _tag: "Slipped", slips: count })

const ledgerFor = (rules: Rules, history: History.History, days: ReadonlyArray<Day>): ReadonlyMap<Day, Judgement> => {
  const plans = Plan.weeks(rules, history.today)
  const starts = [...new Set(days.map(weekStart))]

  return new Map(starts.flatMap((start) => weekOf(rules, history, plans.get(start) ?? [], start)))
}

const judgeWith =
  (rules: Rules, history: History.History, ledger: ReadonlyMap<Day, Judgement>) =>
  (day: Day): Judgement => {
    if (!isTracked(rules, day)) return { _tag: "Untracked" }
    if (rules.kind === "avoid") return avoided(History.countOn(history, rules.id, day))

    return ledger.get(day) ?? off
  }

const ledgerIfDone = (rules: Rules, history: History.History, days: ReadonlyArray<Day>) =>
  rules.kind === "avoid" ? new Map<Day, Judgement>() : ledgerFor(rules, history, days)

export const judgeDays = (rules: Rules, history: History.History, days: ReadonlyArray<Day>): ReadonlyArray<Judgement> =>
  days.map(judgeWith(rules, history, ledgerIfDone(rules, history, days)))

export const judge = (rules: Rules, history: History.History, day: Day): Judgement =>
  judgeWith(rules, history, ledgerIfDone(rules, history, [day]))(day)
