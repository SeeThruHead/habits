import { DateTime, Option } from "effect"
import { DayCutoffHour, addDays, dayOf } from "../../kernel/Day.ts"
import type { Day, DayClock } from "../../kernel/Day.ts"
import { ReminderSlot } from "./Preferences.ts"
import type { Reminder } from "./Preferences.ts"

export { ReminderSlot }

export type Schedule = { readonly clock: DayClock; readonly reminders: ReadonlyArray<Reminder> }

export type Due = { readonly slot: ReminderSlot; readonly day: Day; readonly at: DateTime.Utc }

export const lateBy = { minutes: 60 }

export const isDueBy = (habitSlot: ReminderSlot | "anytime", reminder: ReminderSlot): boolean =>
  habitSlot === "anytime" || ReminderSlot.literals.indexOf(habitSlot) <= ReminderSlot.literals.indexOf(reminder)

const wallClock = (clock: DayClock): DayClock => ({ timeZone: clock.timeZone, cutoffHour: DayCutoffHour.make(0) })

export const instantOf = (date: Day, minuteOfDay: number, clock: DayClock): DateTime.Utc => {
  const { year, month, day } = DateTime.toPartsUtc(DateTime.makeUnsafe(`${date}T00:00:00Z`))

  return DateTime.toUtc(
    DateTime.makeZonedUnsafe(
      { year, month, day, hour: Math.floor(minuteOfDay / 60), minute: minuteOfDay % 60 },
      { timeZone: clock.timeZone, adjustForTimeZone: true }
    )
  )
}

const timesAround = (schedule: Schedule, after: DateTime.Utc): ReadonlyArray<Due> => {
  const date = dayOf(after, wallClock(schedule.clock))

  return [date, addDays(date, 1)].flatMap((on) =>
    schedule.reminders
      .filter((reminder) => reminder.on)
      .map((reminder) => {
        const at = instantOf(on, reminder.minute, schedule.clock)

        return { slot: reminder.slot, at, day: dayOf(at, schedule.clock) }
      })
  )
}

export const next = (schedule: Schedule, after: DateTime.Utc): Option.Option<Due> =>
  Option.fromNullishOr(
    timesAround(schedule, after)
      .filter((due) => DateTime.isGreaterThan(due.at, after))
      .toSorted((left, right) => DateTime.toEpochMillis(left.at) - DateTime.toEpochMillis(right.at))[0]
  )
