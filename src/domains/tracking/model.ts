import { Schema } from "effect"
import { Day } from "../../kernel/Day.ts"
import { DeviceId, EntryId, HabitId } from "../../kernel/Ids.ts"

export const EntryKind = Schema.Literals(["done", "retracted"])
export type EntryKind = typeof EntryKind.Type

export const Entry = Schema.Struct({
  id: EntryId,
  habitId: HabitId,
  kind: EntryKind,
  forDay: Day,
  occurredAt: Schema.DateTimeUtcFromString,
  deviceId: DeviceId,
  retracts: Schema.NullOr(EntryId)
})
export type Entry = typeof Entry.Type

export class FutureDay extends Schema.TaggedError<FutureDay, { readonly brand: unique symbol }>()("FutureDay", {
  forDay: Day,
  today: Day
}) {}

export class EntryNotFound extends Schema.TaggedError<EntryNotFound, { readonly brand: unique symbol }>()(
  "EntryNotFound",
  { entryId: EntryId }
) {}

export class NotUndoable extends Schema.TaggedError<NotUndoable, { readonly brand: unique symbol }>()("NotUndoable", {
  entryId: EntryId
}) {
  override get message() {
    return "An undo can't be undone; log the habit again instead"
  }
}

export class NothingToUndo extends Schema.TaggedError<NothingToUndo, { readonly brand: unique symbol }>()(
  "NothingToUndo",
  { habitId: HabitId, forDay: Day }
) {
  override get message() {
    return "There is nothing logged for that day to undo"
  }
}

export class DayFull extends Schema.TaggedError<DayFull, { readonly brand: unique symbol }>()("DayFull", {
  habitId: HabitId,
  forDay: Day,
  limit: Schema.Int
}) {
  override get message() {
    return this.limit === 1
      ? "That's already logged for that day"
      : `That's already logged ${this.limit} times for that day, the most it takes`
  }
}

export const Count = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)).pipe(Schema.brand("Count"))
export type Count = typeof Count.Type

export const DayCount = Schema.Struct({ habitId: HabitId, day: Day, count: Count })
export type DayCount = typeof DayCount.Type

const retractedIds = (entries: ReadonlyArray<Entry>): ReadonlySet<EntryId> =>
  new Set(entries.flatMap((entry) => (entry.retracts === null ? [] : [entry.retracts])))

export const completedDays = (entries: ReadonlyArray<Entry>): ReadonlySet<Day> => {
  const retracted = retractedIds(entries)

  return new Set(
    entries.filter((entry) => entry.kind === "done" && !retracted.has(entry.id)).map((entry) => entry.forDay)
  )
}
