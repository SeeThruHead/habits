import { Context, DateTime, Effect, Layer, Schema } from "effect"
import { LiveError, commit, read, storeOf } from "../../framework/Live.ts"
import { Stores } from "../../framework/Stores.ts"
import { BoardId } from "../../kernel/Ids.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { Board, BoardName, Tile } from "./Board.ts"
import { events } from "./Events.ts"

export class DashboardsRepoError extends Schema.TaggedError<DashboardsRepoError, { readonly brand: unique symbol }>()(
  "DashboardsRepoError",
  { cause: Schema.Defect() }
) {}

const repoError = Effect.mapError((cause: LiveError) => new DashboardsRepoError({ cause }))

const TilesJson = Schema.fromJsonString(Schema.Array(Tile))

const Boards = Schema.Array(Schema.Struct({ id: BoardId, name: BoardName, tiles: TilesJson }))

const Found = Schema.Array(Schema.Struct({ id: Schema.String }))

export class DashboardsRepo extends Context.Service<
  DashboardsRepo,
  {
    list(userId: UserId): Effect.Effect<ReadonlyArray<Board>, DashboardsRepoError>
    insert(userId: UserId, board: Board, now: DateTime.Utc): Effect.Effect<void, DashboardsRepoError>
    update(userId: UserId, board: Board, now: DateTime.Utc): Effect.Effect<boolean, DashboardsRepoError>
    remove(userId: UserId, id: BoardId): Effect.Effect<boolean, DashboardsRepoError>
  }
>()("habits/domains/dashboards/DashboardsRepo") {
  static readonly layer: Layer.Layer<DashboardsRepo, never, Stores> = Layer.effect(
    DashboardsRepo,
    Effect.gen(function* () {
      const context = yield* Effect.context<Stores>()

      const exists = Effect.fnUntraced(function* (userId: UserId, id: BoardId) {
        const store = yield* storeOf(userId)

        return (yield* read(store, "SELECT id FROM dashboards_boards WHERE id = $id", { id }, Found)).length > 0
      })

      const list = Effect.fn("DashboardsRepo.list")(
        function* (userId: UserId) {
          const store = yield* storeOf(userId)

          return yield* read(
            store,
            "SELECT id, name, tiles FROM dashboards_boards ORDER BY position, rowid",
            {},
            Boards
          )
        },
        repoError,
        Effect.provideContext(context)
      )

      const insert = Effect.fn("DashboardsRepo.insert")(
        function* (userId: UserId, board: Board, now: DateTime.Utc) {
          const store = yield* storeOf(userId)

          yield* commit(store, events.boardCreated({ board, at: DateTime.formatIso(now) }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const update = Effect.fn("DashboardsRepo.update")(
        function* (userId: UserId, board: Board, now: DateTime.Utc) {
          const store = yield* storeOf(userId)
          if (!(yield* exists(userId, board.id))) return false

          yield* commit(store, events.boardSaved({ board, at: DateTime.formatIso(now) }))

          return true
        },
        repoError,
        Effect.provideContext(context)
      )

      const remove = Effect.fn("DashboardsRepo.remove")(
        function* (userId: UserId, id: BoardId) {
          const store = yield* storeOf(userId)
          if (!(yield* exists(userId, id))) return false

          yield* commit(store, events.boardRemoved({ boardId: id }))

          return true
        },
        repoError,
        Effect.provideContext(context)
      )

      return DashboardsRepo.of({ list, insert, update, remove })
    })
  )
}
