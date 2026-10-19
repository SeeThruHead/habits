import { Cause, Context, DateTime, Effect, Layer, Schema } from "effect"
import { SqlClient, SqlError, SqlSchema } from "effect/sql"
import { BoardId, UserId } from "../../kernel/Ids.ts"
import { Board, BoardName, Tile } from "./Board.ts"

export class DashboardsRepoError extends Schema.TaggedError<DashboardsRepoError, { readonly brand: unique symbol }>()(
  "DashboardsRepoError",
  { cause: Schema.Defect() }
) {}

const repoError = Effect.mapError(
  (cause: SqlError.SqlError | Schema.SchemaError | Cause.NoSuchElementError) => new DashboardsRepoError({ cause })
)

const TilesJson = Schema.fromJsonString(Schema.Array(Tile))

const BoardRow = Schema.Struct({ id: BoardId, name: BoardName, tiles: TilesJson })

const IdRow = Schema.Struct({ id: Schema.String })

const PositionRow = Schema.Struct({ next: Schema.Int })

export class DashboardsRepo extends Context.Service<
  DashboardsRepo,
  {
    list(userId: UserId): Effect.Effect<ReadonlyArray<Board>, DashboardsRepoError>
    insert(userId: UserId, board: Board, now: DateTime.Utc): Effect.Effect<void, DashboardsRepoError>
    update(userId: UserId, board: Board, now: DateTime.Utc): Effect.Effect<boolean, DashboardsRepoError>
    remove(userId: UserId, id: BoardId): Effect.Effect<boolean, DashboardsRepoError>
  }
>()("habits/domains/dashboards/DashboardsRepo") {
  static readonly layer: Layer.Layer<DashboardsRepo, never, SqlClient.SqlClient> = Layer.effect(
    DashboardsRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient
      const encodeTiles = Schema.encodeEffect(TilesJson)

      const boardsOf = SqlSchema.findAll({
        Request: UserId,
        Result: BoardRow,
        execute: (userId) =>
          sql`SELECT id, name, tiles FROM dashboards_boards WHERE user_id = ${userId} ORDER BY position, rowid`
      })

      const nextPosition = SqlSchema.findOne({
        Request: UserId,
        Result: PositionRow,
        execute: (userId) =>
          sql`SELECT COALESCE(MAX(position) + 1, 0) AS next FROM dashboards_boards WHERE user_id = ${userId}`
      })

      const updated = SqlSchema.findAll({
        Request: Schema.Struct({
          userId: UserId,
          id: BoardId,
          name: BoardName,
          tiles: Schema.String,
          now: Schema.String
        }),
        Result: IdRow,
        execute: ({ userId, id, name, tiles, now }) =>
          sql`UPDATE dashboards_boards SET name = ${name}, tiles = ${tiles}, updated_at = ${now} WHERE user_id = ${userId} AND id = ${id} RETURNING id`
      })

      const removed = SqlSchema.findAll({
        Request: Schema.Struct({ userId: UserId, id: BoardId }),
        Result: IdRow,
        execute: ({ userId, id }) =>
          sql`DELETE FROM dashboards_boards WHERE user_id = ${userId} AND id = ${id} RETURNING id`
      })

      const list = Effect.fn("DashboardsRepo.list")(function* (userId: UserId) {
        return yield* boardsOf(userId)
      }, repoError)

      const insert = Effect.fn("DashboardsRepo.insert")(function* (userId: UserId, board: Board, now: DateTime.Utc) {
        const tiles = yield* encodeTiles(board.tiles)
        const { next } = yield* nextPosition(userId)
        const at = DateTime.formatIso(now)

        yield* sql`
          INSERT INTO dashboards_boards (id, user_id, name, position, tiles, created_at, updated_at)
          VALUES (${board.id}, ${userId}, ${board.name}, ${next}, ${tiles}, ${at}, ${at})
        `
      }, repoError)

      const update = Effect.fn("DashboardsRepo.update")(function* (userId: UserId, board: Board, now: DateTime.Utc) {
        const tiles = yield* encodeTiles(board.tiles)
        const rows = yield* updated({ userId, id: board.id, name: board.name, tiles, now: DateTime.formatIso(now) })

        return rows.length > 0
      }, repoError)

      const remove = Effect.fn("DashboardsRepo.remove")(function* (userId: UserId, id: BoardId) {
        return (yield* removed({ userId, id })).length > 0
      }, repoError)

      return DashboardsRepo.of({ list, insert, update, remove })
    })
  )
}
