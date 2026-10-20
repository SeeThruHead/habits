import { addDays } from "../../kernel/Day.ts"
import type { Day } from "../../kernel/Day.ts"
import type { Rules } from "./Rules.ts"

type Offsets = ReadonlyArray<number>

const weekLength = 7

const spreads = (count: number, gap: number, from: number): ReadonlyArray<Offsets> => {
  if (count === 0) return [[]]

  return Array.from({ length: Math.max(0, weekLength - from) }, (_, step) => from + step).flatMap((first) =>
    spreads(count - 1, gap, first + gap).map((rest) => [first, ...rest])
  )
}

const fits = (gap: number) => Math.floor((weekLength - 1) / gap) + 1

const mix = (hash: number) => {
  const shifted = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b)
  const again = Math.imul(shifted ^ (shifted >>> 13), 0xc2b2ae35)

  return (again ^ (again >>> 16)) >>> 0
}

const seed = (text: string) =>
  mix(Array.from(text).reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 0x01000193), 0x811c9dc5))

export const assigned = (rules: Rules, weekStart: Day): ReadonlyArray<Day> => {
  const gap = rules.restDays + 1
  const options = spreads(Math.min(rules.perWeek, fits(gap)), gap, 0)
  const pick = seed(`${rules.id}|${weekStart}`) % options.length

  return options
    .filter((_, index) => index === pick)
    .flatMap((offsets) => offsets.map((offset) => addDays(weekStart, offset)))
}
