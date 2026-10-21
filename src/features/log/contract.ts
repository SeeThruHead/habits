import { Schema } from "effect"
import { HabitNotFound } from "../../domains/catalogue/Habit.ts"
import { DayCount } from "../../domains/tracking/DayCount.ts"
import { DayFull, Entry, EntryNotFound, FutureDay, NotUndoable, NothingToUndo } from "../../domains/tracking/Entry.ts"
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
    "Log one tap of a habit for a day (today when forDay is left out). A check habit takes one tap a day, a count habit up to its target, and an avoid habit one tap a day meaning you slipped; an avoid habit with no tap counts as an avoided day. Taps past that limit fail with DayFull. Callers that retry pass their own entryId so a repeat is recorded once.",
  input: { habitId: HabitId, forDay: Schema.optionalKey(Day), ...Stamp },
  success: Entry,
  error: Schema.Union([HabitNotFound, FutureDay, DayFull])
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

const Recorded = {
  entryId: EntryId,
  habitId: HabitId,
  forDay: Day,
  occurredAt: Schema.DateTimeUtcFromString,
  deviceId: DeviceId
}

export const PendingEntry = Schema.Union([
  Schema.TaggedStruct("Log", Recorded),
  Schema.TaggedStruct("UndoLast", Recorded)
])
export type PendingEntry = typeof PendingEntry.Type

export const SyncResult = Schema.Struct({
  entryId: EntryId,
  applied: Schema.Boolean,
  reason: Schema.NullOr(Schema.String)
})
export type SyncResult = typeof SyncResult.Type

export const SyncEntries = Action.command("SyncEntries", {
  description:
    "Send the taps (Log) and undos (UndoLast) a device recorded, possibly while offline, in the order they happened. Each is applied once: an entryId the server already has is ignored. An entry the server refuses (a full day, a future day, nothing to undo, an archived habit) is reported with its reason and dropped. Returns what happened to each entry and the counts afterwards.",
  input: { entries: Schema.Array(PendingEntry) },
  success: Schema.Struct({ results: Schema.Array(SyncResult), counts: Counts }),
  error: Schema.Never
})
