import { assert, describe, it } from "@effect/vitest"
import { DateTime, Option } from "effect"
import { DayCutoffHour } from "../../kernel/Day.ts"
import { MinuteOfDay, changesReminders, defaultReminders } from "./Preferences.ts"
import * as ReminderTimes from "./ReminderTimes.ts"

const toronto = { timeZone: DateTime.zoneMakeNamedUnsafe("America/Toronto"), cutoffHour: DayCutoffHour.make(2) }

const schedule = { clock: toronto, reminders: defaultReminders }

const at = (iso: string) => DateTime.makeUnsafe(iso)

const nextAfter = (iso: string, given = schedule) =>
  Option.map(ReminderTimes.next(given, at(iso)), (due) => ({
    slot: String(due.slot),
    day: String(due.day),
    at: DateTime.formatIso(due.at)
  }))

describe("ReminderTimes", () => {
  it("the next reminder is the next one switched on, at its wall-clock time in the user's zone", () => {
    assert.deepStrictEqual(
      nextAfter("2026-10-20T11:00:00Z"),
      Option.some({ slot: "morning", day: "2026-10-20", at: "2026-10-20T12:00:00.000Z" })
    )
    assert.deepStrictEqual(
      nextAfter("2026-10-20T12:00:00Z"),
      Option.some({ slot: "evening", day: "2026-10-20", at: "2026-10-21T00:30:00.000Z" })
    )
  })

  it("after the last one of the day comes tomorrow's first, and the clocks going back moves it an hour", () => {
    assert.deepStrictEqual(
      nextAfter("2026-10-21T00:30:00Z"),
      Option.some({ slot: "morning", day: "2026-10-21", at: "2026-10-21T12:00:00.000Z" })
    )
    assert.deepStrictEqual(
      nextAfter("2026-11-01T02:00:00Z"),
      Option.some({ slot: "morning", day: "2026-11-01", at: "2026-11-01T13:00:00.000Z" })
    )
  })

  it("a reminder before the day's cutoff belongs to the day before", () => {
    const early = { clock: toronto, reminders: [{ slot: "morning" as const, on: true, minute: MinuteOfDay.make(60) }] }

    assert.deepStrictEqual(
      nextAfter("2026-10-20T04:00:00Z", early),
      Option.some({ slot: "morning", day: "2026-10-19", at: "2026-10-20T05:00:00.000Z" })
    )
  })

  it("with every reminder off there is nothing to wait for", () => {
    const off = { clock: toronto, reminders: defaultReminders.map((reminder) => ({ ...reminder, on: false })) }

    assert.isTrue(Option.isNone(ReminderTimes.next(off, at("2026-10-20T11:00:00Z"))))
    assert.deepStrictEqual(ReminderTimes.lateBy, { minutes: 60 })
  })

  it("a reminder covers habits for its time of day and earlier, and habits for any time", () => {
    assert.isTrue(ReminderTimes.isDueBy("morning", "morning"))
    assert.isTrue(ReminderTimes.isDueBy("anytime", "morning"))
    assert.isFalse(ReminderTimes.isDueBy("evening", "afternoon"))
    assert.isTrue(ReminderTimes.isDueBy("afternoon", "evening"))
  })

  it("only a change to reminders, the time zone or the day's end moves the schedule", () => {
    assert.isTrue(changesReminders({ reminders: defaultReminders }))
    assert.isTrue(changesReminders({ dayCutoffHour: DayCutoffHour.make(3) }))
    assert.isFalse(changesReminders({ away: true }))
  })
})
