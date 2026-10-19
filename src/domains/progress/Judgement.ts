import type { Day } from "../../kernel/Day.ts"
import * as History from "./History.ts"
import { isMet, isTracked } from "./Rules.ts"
import type { Rules } from "./Rules.ts"
import { isRestingOn } from "./Week.ts"

export type Judgement =
  | { readonly _tag: "Untracked" }
  | { readonly _tag: "Done" }
  | { readonly _tag: "Partial"; readonly fraction: number }
  | { readonly _tag: "Missed" }
  | { readonly _tag: "Resting" }
  | { readonly _tag: "Clean" }
  | { readonly _tag: "Slipped"; readonly slips: number }

const avoided = (count: number): Judgement => (count === 0 ? { _tag: "Clean" } : { _tag: "Slipped", slips: count })

const done = (rules: Rules, history: History.History, day: Day, count: number): Judgement => {
  if (isMet(rules, count)) return { _tag: "Done" }
  if (count > 0) return { _tag: "Partial", fraction: count / rules.target }

  return isRestingOn(rules, history, day) ? { _tag: "Resting" } : { _tag: "Missed" }
}

export const judge = (rules: Rules, history: History.History, day: Day): Judgement => {
  if (!isTracked(rules, day)) return { _tag: "Untracked" }
  const count = History.countOn(history, rules.id, day)

  return rules.kind === "avoid" ? avoided(count) : done(rules, history, day, count)
}
