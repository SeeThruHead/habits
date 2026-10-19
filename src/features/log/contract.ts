import { Schema } from "effect"
import { HabitNotFound } from "../../domains/catalogue/model.ts"
import { DayCount, Entry, EntryNotFound, FutureDay, NotUndoable, NothingToUndo } from "../../domains/tracking/model.ts"
import * as Action from "../../framework/Action.ts"
import { Day } from "../../kernel/Day.ts"
import { DeviceId, EntryId, HabitId } from "../../kernel/Ids.ts"

const Stamp = {
  entryId: Schema.optionalKey(EntryId),
  occurredAt: Schema.optionalKey(Schema.DateTimeUtcFromString),
  deviceId: Schema.optionalKey(DeviceId)
}

export const LogHabit = Action.command("LogHabit", {
  description:
    "Log one tap of a habit for a day (today when forDay is left out). For a count habit each tap adds one; for an avoid habit each tap is a slip. Callers that retry pass their own entryId so a repeat is recorded once.",
  input: { habitId: HabitId, forDay: Schema.optionalKey(Day), ...Stamp },
  success: Entry,
  error: Schema.Union([HabitNotFound, FutureDay])
})

export const UndoEntry = Action.command("UndoEntry", {
  description: "Undo a specific earlier entry by recording a retraction that points at it.",
  input: { retracts: EntryId, ...Stamp },
  success: Entry,
  error: Schema.Union([EntryNotFound, NotUndoable])
})

export const UndoLast = Action.command("UndoLast", {
  description: "Undo the most recent tap of a habit on a day (today when forDay is left out).",
  input: { habitId: HabitId, forDay: Schema.optionalKey(Day), ...Stamp },
  success: Entry,
  error: Schema.Union([HabitNotFound, NothingToUndo])
})

export const Counts = Schema.Struct({ today: Day, from: Day, to: Day, counts: Schema.Array(DayCount) })
export type Counts = typeof Counts.Type

export const GetCounts = Action.query("GetCounts", {
  description:
    "Taps per habit per day between from and to (inclusive). Defaults to the last 26 weeks up to today. Retracted taps are not counted.",
  input: { from: Schema.optionalKey(Day), to: Schema.optionalKey(Day) },
  success: Counts,
  error: Schema.Never
})
