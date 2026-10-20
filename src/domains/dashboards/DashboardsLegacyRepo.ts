import { Cause, Context, Effect, Layer, Schema } from "effect"
import { SqlClient, SqlError, SqlSchema } from "effect/sql"
import { encoded } from "../../framework/Live.ts"
import type { Encoded } from "../../framework/Live.ts"
import { BoardId, UserId } from "../../kernel/Ids.ts"
import { BoardName, Tile } from "./Board.ts"
import { DashboardsRepoError } from "./DashboardsRepo.ts"
import { events } from "./Events.ts"

const repoError = Effect.mapError(
  (cause: SqlError.SqlError | Schema.SchemaError | Cause.NoSuchElementError) => new DashboardsRepoError({ cause })
)

const BoardRow = Schema.Struct({
  id: BoardId,
  name: BoardName,
  tiles: Schema.fromJsonString(Schema.Array(Tile)),
  created_at: Schema.String
})

export class DashboardsLegacyRepo extends Context.Service<
  DashboardsLegacyRepo,
  { eventsFor(userId: UserId): Effect.Effect<ReadonlyArray<Encoded>, DashboardsRepoError> }
>()("habits/domains/dashboards/DashboardsLegacyRepo") {
  static readonly layer: Layer.Layer<DashboardsLegacyRepo, never, SqlClient.SqlClient> = Layer.effect(
    DashboardsLegacyRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const boardsOf = SqlSchema.findAll({
        Request: UserId,
        Result: BoardRow,
        execute: (userId) =>
          sql`SELECT id, name, tiles, created_at FROM dashboards_boards WHERE user_id = ${userId} ORDER BY position, rowid`
      })

      const eventsFor = Effect.fn("DashboardsLegacyRepo.eventsFor")(function* (userId: UserId) {
        return yield* Effect.forEach(yield* boardsOf(userId), (row) =>
          encoded(events.boardCreated, { board: { id: row.id, name: row.name, tiles: row.tiles }, at: row.created_at })
        )
      }, repoError)

      return DashboardsLegacyRepo.of({ eventsFor })
    })
  )
}
