import { Cause, Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import { SqlClient, SqlError, SqlSchema } from "effect/sql"
import { Day } from "../../kernel/Day.ts"
import { EntryId, HabitId, UserId } from "../../kernel/Ids.ts"
import { Count, DayCount } from "./DayCount.ts"
import { Entry } from "./Entry.ts"

export class TrackingRepoError extends Schema.TaggedError<TrackingRepoError, { readonly brand: unique symbol }>()(
  "TrackingRepoError",
  { cause: Schema.Defect() }
) {}

const repoError = Effect.mapError(
  (cause: SqlError.SqlError | Schema.SchemaError | Cause.NoSuchElementError) => new TrackingRepoError({ cause })
)

const schemaVersion = 1

const EntryRow = Schema.Struct({
  id: Schema.String,
  habit_id: Schema.String,
  kind: Schema.String,
  for_day: Schema.String,
  occurred_at: Schema.String,
  device_id: Schema.String,
  retracts: Schema.NullOr(Schema.String)
})

const toEntry = (row: typeof EntryRow.Type) =>
  Schema.decodeUnknownEffect(Entry)({
    id: row.id,
    habitId: row.habit_id,
    kind: row.kind,
    forDay: row.for_day,
    occurredAt: row.occurred_at,
    deviceId: row.device_id,
    retracts: row.retracts
  })

export class TrackingRepo extends Context.Service<
  TrackingRepo,
  {
    insertEntry(userId: UserId, entry: Entry, now: DateTime.Utc): Effect.Effect<Entry, TrackingRepoError>
    findEntry(userId: UserId, id: EntryId): Effect.Effect<Option.Option<Entry>, TrackingRepoError>
    entriesFor(userId: UserId, habitId: HabitId): Effect.Effect<ReadonlyArray<Entry>, TrackingRepoError>
    latestActive(userId: UserId, habitId: HabitId, day: Day): Effect.Effect<Option.Option<Entry>, TrackingRepoError>
    dayCounts(userId: UserId, from: Day, to: Day): Effect.Effect<ReadonlyArray<DayCount>, TrackingRepoError>
    countOn(userId: UserId, habitId: HabitId, day: Day): Effect.Effect<number, TrackingRepoError>
  }
>()("habits/domains/tracking/TrackingRepo") {
  static readonly layer: Layer.Layer<TrackingRepo, never, SqlClient.SqlClient> = Layer.effect(
    TrackingRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const entryById = SqlSchema.findOneOption({
        Request: Schema.Struct({ userId: UserId, id: EntryId }),
        Result: EntryRow,
        execute: ({ userId, id }) => sql`SELECT * FROM tracking_entries WHERE user_id = ${userId} AND id = ${id}`
      })

      const storedEntry = SqlSchema.findOne({
        Request: Schema.Struct({ userId: UserId, id: EntryId }),
        Result: EntryRow,
        execute: ({ userId, id }) => sql`SELECT * FROM tracking_entries WHERE user_id = ${userId} AND id = ${id}`
      })

      const entriesOf = SqlSchema.findAll({
        Request: Schema.Struct({ userId: UserId, habitId: HabitId }),
        Result: EntryRow,
        execute: ({ userId, habitId }) =>
          sql`SELECT * FROM tracking_entries WHERE user_id = ${userId} AND habit_id = ${habitId} ORDER BY occurred_at, rowid`
      })

      const latestOf = SqlSchema.findOneOption({
        Request: Schema.Struct({ userId: UserId, habitId: HabitId, day: Day }),
        Result: EntryRow,
        execute: ({ userId, habitId, day }) => sql`
          SELECT * FROM tracking_entries e
          WHERE e.user_id = ${userId} AND e.habit_id = ${habitId} AND e.for_day = ${day} AND e.kind = 'done'
            AND NOT EXISTS (SELECT 1 FROM tracking_entries r WHERE r.user_id = e.user_id AND r.retracts = e.id)
          ORDER BY e.occurred_at DESC, e.rowid DESC
          LIMIT 1
        `
      })

      const countsOf = SqlSchema.findAll({
        Request: Schema.Struct({ userId: UserId, from: Day, to: Day }),
        Result: Schema.Struct({ habit_id: HabitId, for_day: Day, count: Count }),
        execute: ({ userId, from, to }) => sql`
          SELECT e.habit_id, e.for_day, COUNT(*) AS count FROM tracking_entries e
          WHERE e.user_id = ${userId} AND e.kind = 'done' AND e.for_day BETWEEN ${from} AND ${to}
            AND NOT EXISTS (SELECT 1 FROM tracking_entries r WHERE r.user_id = e.user_id AND r.retracts = e.id)
          GROUP BY e.habit_id, e.for_day
          ORDER BY e.for_day, e.habit_id
        `
      })

      const insertEntry = Effect.fn("TrackingRepo.insertEntry")(function* (
        userId: UserId,
        entry: Entry,
        now: DateTime.Utc
      ) {
        yield* sql`
          INSERT OR IGNORE INTO tracking_entries
            (id, user_id, habit_id, kind, for_day, occurred_at, recorded_at, device_id, retracts, schema_version)
          VALUES
            (${entry.id}, ${userId}, ${entry.habitId}, ${entry.kind}, ${entry.forDay},
             ${DateTime.formatIso(entry.occurredAt)}, ${DateTime.formatIso(now)}, ${entry.deviceId},
             ${entry.retracts}, ${schemaVersion})
        `

        return yield* toEntry(yield* storedEntry({ userId, id: entry.id }))
      }, repoError)

      const findEntry = Effect.fn("TrackingRepo.findEntry")(function* (userId: UserId, id: EntryId) {
        const row = yield* entryById({ userId, id })
        if (Option.isNone(row)) return Option.none<Entry>()

        return Option.some(yield* toEntry(row.value))
      }, repoError)

      const entriesFor = Effect.fn("TrackingRepo.entriesFor")(function* (userId: UserId, habitId: HabitId) {
        const rows = yield* entriesOf({ userId, habitId })

        return yield* Effect.forEach(rows, toEntry)
      }, repoError)

      const latestActive = Effect.fn("TrackingRepo.latestActive")(function* (
        userId: UserId,
        habitId: HabitId,
        day: Day
      ) {
        const row = yield* latestOf({ userId, habitId, day })
        if (Option.isNone(row)) return Option.none<Entry>()

        return Option.some(yield* toEntry(row.value))
      }, repoError)

      const dayCounts = Effect.fn("TrackingRepo.dayCounts")(function* (userId: UserId, from: Day, to: Day) {
        const rows = yield* countsOf({ userId, from, to })

        return rows.map((row) => ({ habitId: row.habit_id, day: row.for_day, count: row.count }))
      }, repoError)

      const countOf = SqlSchema.findOne({
        Request: Schema.Struct({ userId: UserId, habitId: HabitId, day: Day }),
        Result: Schema.Struct({ count: Count }),
        execute: ({ userId, habitId, day }) => sql`
          SELECT COUNT(*) AS count FROM tracking_entries e
          WHERE e.user_id = ${userId} AND e.habit_id = ${habitId} AND e.for_day = ${day} AND e.kind = 'done'
            AND NOT EXISTS (SELECT 1 FROM tracking_entries r WHERE r.user_id = e.user_id AND r.retracts = e.id)
        `
      })

      const countOn = Effect.fn("TrackingRepo.countOn")(function* (userId: UserId, habitId: HabitId, day: Day) {
        return (yield* countOf({ userId, habitId, day })).count
      }, repoError)

      return TrackingRepo.of({ insertEntry, findEntry, entriesFor, latestActive, dayCounts, countOn })
    })
  )
}
