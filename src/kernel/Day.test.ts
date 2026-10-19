import { assert, describe, it } from "@effect/vitest"
import { Arbitrary, DateTime, Exit, Schema } from "effect"
import { Day, DayCutoffHour, TimeZoneName, addDays, dayOf, daysBetween, earliest, isAfter, weekStart } from "./Day.ts"
import type { DayClock } from "./Day.ts"

const epoch = Day.make("2000-01-01")

const AnyDay = Arbitrary.schema(Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 40_000 }))).pipe(
  Arbitrary.map((offset) => addDays(epoch, offset))
)

const Offset = Schema.Int.check(Schema.isBetween({ minimum: -2_000, maximum: 2_000 }))

const at = (iso: string) => DateTime.makeUnsafe(iso)

const toronto = (cutoff: number): DayClock => ({
  timeZone: DateTime.zoneMakeNamedUnsafe("America/Toronto"),
  cutoffHour: DayCutoffHour.make(cutoff)
})

describe("Day", () => {
  it("knows month and year boundaries and leap days", () => {
    assert.strictEqual(addDays(Day.make("2026-12-31"), 1), "2027-01-01")
    assert.strictEqual(addDays(Day.make("2028-02-28"), 1), "2028-02-29")
    assert.strictEqual(addDays(Day.make("2026-03-01"), -1), "2026-02-28")
    assert.strictEqual(daysBetween(Day.make("2026-01-01"), Day.make("2027-01-01")), 365)
  })

  it.prop("adding then counting days gets back the same number", { day: AnyDay, offset: Offset }, ({ day, offset }) => {
    assert.strictEqual(daysBetween(day, addDays(day, offset)), offset)
    assert.strictEqual(addDays(addDays(day, offset), -offset), day)
  })

  it.prop("a later day sorts after an earlier one", { day: AnyDay, offset: Offset }, ({ day, offset }) => {
    assert.strictEqual(isAfter(addDays(day, offset), day), offset > 0)
  })

  it.prop("weeks start on the Sunday on or before the day", { day: AnyDay }, ({ day }) => {
    const start = weekStart(day)
    const sunday = DateTime.getPartUtc(DateTime.makeUnsafe(`${start}T00:00:00Z`), "weekDay")

    assert.strictEqual(sunday, 0)
    assert.isAtLeast(daysBetween(start, day), 0)
    assert.isAtMost(daysBetween(start, day), 6)
    assert.strictEqual(weekStart(start), start)
  })

  it("a day starts at the cutoff hour in the user's time zone, not at midnight UTC", () => {
    assert.strictEqual(dayOf(at("2026-10-19T05:30:00Z"), toronto(2)), "2026-10-18")
    assert.strictEqual(dayOf(at("2026-10-19T06:30:00Z"), toronto(2)), "2026-10-19")
    assert.strictEqual(dayOf(at("2026-10-19T05:30:00Z"), toronto(0)), "2026-10-19")
    assert.strictEqual(dayOf(at("2026-10-18T16:00:00Z"), toronto(2)), "2026-10-18")
  })

  it("rejects malformed days and out-of-range cutoffs", () => {
    assert.isFalse(Schema.is(Day)("2026-1-1"))
    assert.isFalse(Schema.is(DayCutoffHour)(7))
    assert.isTrue(Schema.is(DayCutoffHour)(0))
  })
})

describe("TimeZoneName", () => {
  it("accepts IANA zones and explains what is wrong with anything else", () => {
    assert.isTrue(Schema.is(TimeZoneName)("America/Toronto"))
    const result = Schema.decodeUnknownExit(TimeZoneName)("Mars/Olympus")

    assert.isTrue(Exit.isFailure(result))
    assert.include(String(result), "unknown IANA time zone")
  })

  it("the earliest of some days is the first one on the calendar", () => {
    assert.strictEqual(earliest(Day.make("2026-10-18"), [Day.make("2026-10-20"), Day.make("2026-01-02")]), "2026-01-02")
    assert.strictEqual(earliest(Day.make("2026-10-18"), []), "2026-10-18")
  })
})
