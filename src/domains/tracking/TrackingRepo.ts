import { Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import { Stores } from "../../framework/Stores.ts"
import { LiveError, commit, read, storeOf } from "../../framework/Live.ts"
import { Day } from "../../kernel/Day.ts"
import type { Day as DayValue } from "../../kernel/Day.ts"
import { HabitId } from "../../kernel/Ids.ts"
import type { EntryId, UserId } from "../../kernel/Ids.ts"
import { Count, DayCount } from "./DayCount.ts"
import { Entry } from "./Entry.ts"
import { activeCountSql, events } from "./Events.ts"

export class TrackingRepoError extends Schema.TaggedError<TrackingRepoError, { readonly brand: unique symbol }>()(
  "TrackingRepoError",
  { cause: Schema.Defect() }
) {}

const repoError = Effect.mapError((cause: LiveError | Schema.SchemaError) => new TrackingRepoError({ cause }))

export const EntryRow = Schema.Struct({
  id: Schema.String,
  habit_id: Schema.String,
  kind: Schema.String,
  for_day: Schema.String,
  occurred_at: Schema.String,
  device_id: Schema.String,
  retracts: Schema.NullOr(Schema.String)
})

export const toEntry = (row: typeof EntryRow.Type) =>
  Schema.decodeUnknownEffect(Entry)({
    id: row.id,
    habitId: row.habit_id,
    kind: row.kind,
    forDay: row.for_day,
    occurredAt: row.occurred_at,
    deviceId: row.device_id,
    retracts: row.retracts
  })

const Rows = Schema.Array(EntryRow)

const Counts = Schema.Array(Schema.Struct({ habit_id: HabitId, for_day: Day, count: Count }))

const Total = Schema.Tuple([Schema.Struct({ count: Count })])

const active = "kind = 'done' AND NOT EXISTS (SELECT 1 FROM tracking_entries r WHERE r.retracts = e.id)"

const rows = (userId: UserId, query: string, bind: { readonly [key: string]: string }) =>
  Effect.flatMap(storeOf(userId), (store) => read(store, query, bind, Rows))

const first = (userId: UserId, query: string, bind: { readonly [key: string]: string }) =>
  Effect.flatMap(rows(userId, query, bind), (found) =>
    found[0] === undefined ? Effect.succeed(Option.none<Entry>()) : Effect.map(toEntry(found[0]), Option.some)
  )

export class TrackingRepo extends Context.Service<
  TrackingRepo,
  {
    insertEntry(
      userId: UserId,
      entry: Entry,
      now: DateTime.Utc,
      limit: number | null
    ): Effect.Effect<Entry, TrackingRepoError>
    findEntry(userId: UserId, id: EntryId): Effect.Effect<Option.Option<Entry>, TrackingRepoError>
    entriesFor(userId: UserId, habitId: HabitId): Effect.Effect<ReadonlyArray<Entry>, TrackingRepoError>
    latestActive(
      userId: UserId,
      habitId: HabitId,
      day: DayValue
    ): Effect.Effect<Option.Option<Entry>, TrackingRepoError>
    dayCounts(userId: UserId, from: DayValue, to: DayValue): Effect.Effect<ReadonlyArray<DayCount>, TrackingRepoError>
    countOn(userId: UserId, habitId: HabitId, day: DayValue): Effect.Effect<number, TrackingRepoError>
  }
>()("habits/domains/tracking/TrackingRepo") {
  static readonly layer: Layer.Layer<TrackingRepo, never, Stores> = Layer.effect(
    TrackingRepo,
    Effect.gen(function* () {
      const context = yield* Effect.context<Stores>()

      const insertEntry = Effect.fn("TrackingRepo.insertEntry")(
        function* (userId: UserId, entry: Entry, now: DateTime.Utc, limit: number | null) {
          const store = yield* storeOf(userId)

          yield* commit(store, events.entryRecorded({ entry, recordedAt: DateTime.formatIso(now), limit }))

          return entry
        },
        repoError,
        Effect.provideContext(context)
      )

      const findEntry = Effect.fn("TrackingRepo.findEntry")(
        function* (userId: UserId, id: EntryId) {
          return yield* first(userId, "SELECT * FROM tracking_entries WHERE id = $id", { id })
        },
        repoError,
        Effect.provideContext(context)
      )

      const entriesFor = Effect.fn("TrackingRepo.entriesFor")(
        function* (userId: UserId, habitId: HabitId) {
          const found = yield* rows(
            userId,
            "SELECT * FROM tracking_entries WHERE habit_id = $habitId ORDER BY occurred_at, rowid",
            { habitId }
          )

          return yield* Effect.forEach(found, toEntry)
        },
        repoError,
        Effect.provideContext(context)
      )

      const latestActive = Effect.fn("TrackingRepo.latestActive")(
        function* (userId: UserId, habitId: HabitId, day: DayValue) {
          return yield* first(
            userId,
            `SELECT * FROM tracking_entries e WHERE habit_id = $habitId AND for_day = $day AND ${active}
           ORDER BY occurred_at DESC, rowid DESC LIMIT 1`,
            { habitId, day }
          )
        },
        repoError,
        Effect.provideContext(context)
      )

      const dayCounts = Effect.fn("TrackingRepo.dayCounts")(
        function* (userId: UserId, from: DayValue, to: DayValue) {
          const store = yield* storeOf(userId)
          const found = yield* read(
            store,
            `SELECT habit_id, for_day, COUNT(*) AS count FROM tracking_entries e
           WHERE ${active} AND for_day BETWEEN $from AND $to
           GROUP BY habit_id, for_day ORDER BY for_day, habit_id`,
            { from, to },
            Counts
          )

          return found.map((row) => ({ habitId: row.habit_id, day: row.for_day, count: row.count }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const countOn = Effect.fn("TrackingRepo.countOn")(
        function* (userId: UserId, habitId: HabitId, day: DayValue) {
          const store = yield* storeOf(userId)
          const found = yield* read(store, activeCountSql, { habitId, forDay: day }, Total)

          return found[0].count
        },
        repoError,
        Effect.provideContext(context)
      )

      return TrackingRepo.of({ insertEntry, findEntry, entriesFor, latestActive, dayCounts, countOn })
    })
  )
}
