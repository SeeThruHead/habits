import { addDays, daysBetween, weekStart } from "../../kernel/Day.ts"
import type { Day } from "../../kernel/Day.ts"
import type { Rules } from "./Rules.ts"

type Offsets = ReadonlyArray<number>

type Chain = { readonly last: Day | null; readonly weeks: ReadonlyMap<Day, ReadonlyArray<Day>> }

const weekLength = 7

const spreads = (count: number, gap: number, from: number): ReadonlyArray<Offsets> => {
  if (count === 0) return [[]]

  return Array.from({ length: Math.max(0, weekLength - from) }, (_, step) => from + step).flatMap((first) =>
    spreads(count - 1, gap, first + gap).map((rest) => [first, ...rest])
  )
}

const fits = (from: number, gap: number) => Math.floor((weekLength - 1 - from) / gap) + 1

const mix = (hash: number) => {
  const shifted = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b)
  const again = Math.imul(shifted ^ (shifted >>> 13), 0xc2b2ae35)

  return (again ^ (again >>> 16)) >>> 0
}

const seed = (text: string) =>
  mix(Array.from(text).reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 0x01000193), 0x811c9dc5))

const firstOpen = (rules: Rules, start: Day, last: Day | null): number => {
  const sinceTracked = Math.max(0, daysBetween(start, rules.trackedSince))

  return last === null ? sinceTracked : Math.max(sinceTracked, daysBetween(start, addDays(last, rules.restDays + 1)))
}

const pickWeek = (rules: Rules, start: Day, last: Day | null): ReadonlyArray<Day> => {
  const gap = rules.restDays + 1
  const from = firstOpen(rules, start, last)
  const options = spreads(Math.min(rules.perWeek, fits(from, gap)), gap, from)
  const pick = seed(`${rules.id}|${start}`) % options.length

  return options
    .filter((_, index) => index === pick)
    .flatMap((offsets) => offsets.map((offset) => addDays(start, offset)))
}

const extend =
  (rules: Rules) =>
  (chain: Chain, start: Day): Chain => {
    const days = pickWeek(rules, start, chain.last)

    return {
      last: days.reduce<Day | null>((_, day) => day, chain.last),
      weeks: new Map([...chain.weeks, [start, days]])
    }
  }

export const weeks = (rules: Rules, through: Day): ReadonlyMap<Day, ReadonlyArray<Day>> => {
  const first = weekStart(rules.trackedSince)
  const count = Math.max(0, Math.floor(daysBetween(first, weekStart(through)) / weekLength) + 1)
  const starts = Array.from({ length: count }, (_, index) => addDays(first, index * weekLength))

  return starts.reduce(extend(rules), { last: null, weeks: new Map() }).weeks
}

export const assigned = (rules: Rules, start: Day): ReadonlyArray<Day> => weeks(rules, start).get(start) ?? []
