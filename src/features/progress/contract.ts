import { Schema } from "effect"
import { ReminderSlot } from "../../domains/identity/ReminderTimes.ts"
import * as Action from "../../framework/Action.ts"
import { Day } from "../../kernel/Day.ts"
import { HabitId } from "../../kernel/Ids.ts"

export const Standing = Schema.Literals([
  "Untracked",
  "Done",
  "Partial",
  "Missed",
  "Resting",
  "Clean",
  "Slipped",
  "Off",
  "MakeUp",
  "MadeUp",
  "Extra"
])

export const HabitProgress = Schema.Struct({
  habitId: HabitId,
  name: Schema.String,
  kind: Schema.Literals(["do", "avoid"]),
  trackedSince: Day,
  today: Standing,
  streak: Schema.Int,
  doneThisWeek: Schema.Int,
  perWeek: Schema.Int,
  score: Schema.NullOr(Schema.Int)
})
export type HabitProgress = typeof HabitProgress.Type

export const GetProgress = Action.query("GetProgress", {
  description:
    "How each habit is going: how it stands today (Done, Partial, Missed, Clean (avoided that day), Slipped, Untracked before trackedSince; for a habit done fewer than 7 times a week, Off on a day it isn't asked for, MakeUp when a missed day this week can still be made up today, Extra when done beyond the week's sessions), its streak (days in a row, or avoided days for an avoided habit), how many times it was done this week against perWeek, and its score over the last four weeks as a percentage of the days it was tracked. Pass habitId for just one.",
  input: { habitId: Schema.optionalKey(HabitId) },
  success: Schema.Array(HabitProgress),
  error: Schema.Never
})

export const SendReminder = Action.command("SendReminder", {
  description:
    "Send the reminder for a time of day (morning, afternoon or evening) to every device with notifications on: one notification naming the habits still to do today that belong to that time or earlier, or to any time. Nothing is sent when everything is done. With onlyOnce, a reminder that already went out for that day is not sent again; the reminder schedule uses this. forDay defaults to today.",
  input: { slot: ReminderSlot, forDay: Schema.optionalKey(Day), onlyOnce: Schema.optionalKey(Schema.Boolean) },
  success: Schema.Struct({ sent: Schema.Boolean, devices: Schema.Int, habits: Schema.Array(Schema.String) }),
  error: Schema.Never
})
