import { describe, expect, it } from "vitest"
import { Schema } from "effect"
import { Day } from "../../kernel/Day.ts"
import { habits } from "../sample/sample.ts"
import * as D from "./derive.ts"
import * as S from "./series.ts"
import { Weeks, weekOptions } from "./range.ts"

const required = <A>(value: A | undefined): A => {
  if (value === undefined) throw new Error("sample fixture is missing")

  return value
}

const habit = required(habits[0])
const other = required(habits[1])
const today = Day.make("2026-10-18")

describe("dates and labels", () => {
  it("names days and weeks in words", () => {
    expect(D.shortDate(today)).toBe("Oct 18")
    expect(D.longDate(today)).toBe("October 18")
    expect(D.weekdayOf(Day.make("2026-10-21"))).toBe("Wednesday")
    expect(D.weekLabels(today, 2)).toEqual(["Oct 11", "Oct 18"])
  })

  it("lists the active habits you build, leaving out archived and avoided ones", () => {
    expect(D.activeDoHabits([habit, { ...other, archived: true }, { ...other, kind: "avoid" }])).toEqual([habit])
  })

  it("a range of weeks shows its days up to today, as weeks once it is longer than four", () => {
    expect(S.visibleDays(4, 3)).toBe(24)
    expect(S.isWeekly(4)).toBe(false)
    expect(S.isWeekly(12)).toBe(true)
    expect(weekOptions.map((option) => Schema.decodeUnknownSync(Weeks)(option.value))).toEqual([4, 12, 26])
  })
})
