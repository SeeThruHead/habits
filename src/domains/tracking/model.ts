import { Schema } from "effect";
import { Day } from "../../kernel/Day.ts";
import { DeviceId, EntryId, HabitId } from "../../kernel/Ids.ts";

export const EntryKind = Schema.Literals(["done", "retracted"]);
export type EntryKind = typeof EntryKind.Type;

export const Entry = Schema.Struct({
  id: EntryId,
  habitId: HabitId,
  kind: EntryKind,
  forDay: Day,
  occurredAt: Schema.DateTimeUtcFromString,
  deviceId: DeviceId,
  retracts: Schema.NullOr(EntryId),
});
export type Entry = typeof Entry.Type;

export class FutureDay extends Schema.TaggedError<FutureDay, { readonly brand: unique symbol }>()(
  "FutureDay",
  {
    forDay: Day,
    today: Day,
  },
) {}

export class EntryNotFound extends Schema.TaggedError<
  EntryNotFound,
  { readonly brand: unique symbol }
>()("EntryNotFound", { entryId: EntryId }) {}

const retractedIds = (entries: ReadonlyArray<Entry>): ReadonlySet<EntryId> =>
  new Set(entries.flatMap((entry) => (entry.retracts === null ? [] : [entry.retracts])));

export const completedDays = (entries: ReadonlyArray<Entry>): ReadonlySet<Day> => {
  const retracted = retractedIds(entries);

  return new Set(
    entries
      .filter((entry) => entry.kind === "done" && !retracted.has(entry.id))
      .map((entry) => entry.forDay),
  );
};
