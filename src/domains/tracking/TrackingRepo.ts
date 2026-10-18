import { Context, DateTime, Effect, Layer, Option, Schema } from "effect";
import { SqlClient, SqlError, SqlSchema } from "effect/sql";
import { EntryId, HabitId, UserId } from "../../kernel/Ids.ts";
import { Entry } from "./model.ts";

export class TrackingRepoError extends Schema.TaggedError<
  TrackingRepoError,
  { readonly brand: unique symbol }
>()("TrackingRepoError", { cause: Schema.Defect() }) {}

const repoError = Effect.mapError(
  (cause: SqlError.SqlError | Schema.SchemaError) => new TrackingRepoError({ cause }),
);

const schemaVersion = 1;

const EntryRow = Schema.Struct({
  id: Schema.String,
  habit_id: Schema.String,
  kind: Schema.String,
  for_day: Schema.String,
  occurred_at: Schema.String,
  device_id: Schema.String,
  retracts: Schema.NullOr(Schema.String),
});

const toEntry = (row: typeof EntryRow.Type) =>
  Schema.decodeUnknownEffect(Entry)({
    id: row.id,
    habitId: row.habit_id,
    kind: row.kind,
    forDay: row.for_day,
    occurredAt: row.occurred_at,
    deviceId: row.device_id,
    retracts: row.retracts,
  });

export class TrackingRepo extends Context.Service<
  TrackingRepo,
  {
    insertEntry(
      userId: UserId,
      entry: Entry,
      now: DateTime.Utc,
    ): Effect.Effect<void, TrackingRepoError>;
    findEntry(userId: UserId, id: EntryId): Effect.Effect<Option.Option<Entry>, TrackingRepoError>;
    entriesFor(
      userId: UserId,
      habitId: HabitId,
    ): Effect.Effect<ReadonlyArray<Entry>, TrackingRepoError>;
  }
>()("habits/domains/tracking/TrackingRepo") {
  static readonly layer: Layer.Layer<TrackingRepo, never, SqlClient.SqlClient> = Layer.effect(
    TrackingRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;

      const entryById = SqlSchema.findOneOption({
        Request: Schema.Struct({ userId: UserId, id: EntryId }),
        Result: EntryRow,
        execute: ({ userId, id }) =>
          sql`SELECT * FROM tracking_entries WHERE user_id = ${userId} AND id = ${id}`,
      });

      const entriesOf = SqlSchema.findAll({
        Request: Schema.Struct({ userId: UserId, habitId: HabitId }),
        Result: EntryRow,
        execute: ({ userId, habitId }) =>
          sql`SELECT * FROM tracking_entries WHERE user_id = ${userId} AND habit_id = ${habitId} ORDER BY occurred_at`,
      });

      const insertEntry = Effect.fn("TrackingRepo.insertEntry")(function* (
        userId: UserId,
        entry: Entry,
        now: DateTime.Utc,
      ) {
        yield* sql`
          INSERT OR IGNORE INTO tracking_entries
            (id, user_id, habit_id, kind, for_day, occurred_at, recorded_at, device_id, retracts, schema_version)
          VALUES
            (${entry.id}, ${userId}, ${entry.habitId}, ${entry.kind}, ${entry.forDay},
             ${DateTime.formatIso(entry.occurredAt)}, ${DateTime.formatIso(now)}, ${entry.deviceId},
             ${entry.retracts}, ${schemaVersion})
        `;
      }, repoError);

      const findEntry = Effect.fn("TrackingRepo.findEntry")(function* (
        userId: UserId,
        id: EntryId,
      ) {
        const row = yield* entryById({ userId, id });
        if (Option.isNone(row)) return Option.none<Entry>();

        return Option.some(yield* toEntry(row.value));
      }, repoError);

      const entriesFor = Effect.fn("TrackingRepo.entriesFor")(function* (
        userId: UserId,
        habitId: HabitId,
      ) {
        const rows = yield* entriesOf({ userId, habitId });

        return yield* Effect.forEach(rows, toEntry);
      }, repoError);

      return TrackingRepo.of({ insertEntry, findEntry, entriesFor });
    }),
  );
}
