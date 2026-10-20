import { Cause, Context, Effect, Layer, Schema } from "effect"
import { SqlClient, SqlError, SqlSchema } from "effect/sql"
import { encoded } from "../../framework/Live.ts"
import type { Encoded } from "../../framework/Live.ts"
import { UserId } from "../../kernel/Ids.ts"
import { events } from "./Events.ts"
import { EntryRow, TrackingRepoError, toEntry } from "./TrackingRepo.ts"

const repoError = Effect.mapError(
  (cause: SqlError.SqlError | Schema.SchemaError | Cause.NoSuchElementError) => new TrackingRepoError({ cause })
)

const EntryWithTime = Schema.Struct({ ...EntryRow.fields, recorded_at: Schema.String })

export class TrackingLegacyRepo extends Context.Service<
  TrackingLegacyRepo,
  { eventsFor(userId: UserId): Effect.Effect<ReadonlyArray<Encoded>, TrackingRepoError> }
>()("habits/domains/tracking/TrackingLegacyRepo") {
  static readonly layer: Layer.Layer<TrackingLegacyRepo, never, SqlClient.SqlClient> = Layer.effect(
    TrackingLegacyRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const entriesOf = SqlSchema.findAll({
        Request: UserId,
        Result: EntryWithTime,
        execute: (userId) => sql`SELECT * FROM tracking_entries WHERE user_id = ${userId} ORDER BY rowid`
      })

      const eventsFor = Effect.fn("TrackingLegacyRepo.eventsFor")(function* (userId: UserId) {
        return yield* Effect.forEach(yield* entriesOf(userId), (row) =>
          Effect.flatMap(toEntry(row), (entry) =>
            encoded(events.entryRecorded, { entry, recordedAt: row.recorded_at, limit: null })
          )
        )
      }, repoError)

      return TrackingLegacyRepo.of({ eventsFor })
    })
  )
}
