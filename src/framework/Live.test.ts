import { assert, describe, it } from "@effect/vitest"
import { Effect, Exit, Schema } from "effect"
import { freshStore } from "../../test/live.ts"
import { events } from "../domains/dashboards/Events.ts"
import { BoardId } from "../kernel/Ids.ts"
import { BoardName } from "../domains/dashboards/Board.ts"
import { afterSuccess, commit, read } from "./Live.ts"

const board = { id: BoardId.make("01900000-0000-7000-8000-0000000000b1"), name: BoardName.make("Mine"), tiles: [] }

const boards = (store: Effect.Success<typeof freshStore>) =>
  read(store, "SELECT id FROM dashboards_boards", {}, Schema.Array(Schema.Struct({ id: Schema.String })))

describe("Live", () => {
  it.effect("a query that fails, or rows that don't match the schema, are LiveErrors", () =>
    Effect.gen(function* () {
      const store = yield* freshStore

      const missing = yield* read(store, "SELECT * FROM nowhere", {}, Schema.Unknown).pipe(Effect.flip)
      const mismatched = yield* read(
        store,
        "SELECT 1 AS n",
        {},
        Schema.Array(Schema.Struct({ n: Schema.String }))
      ).pipe(Effect.flip)

      assert.strictEqual(missing._tag, "LiveError")
      assert.strictEqual(mismatched._tag, "LiveError")
    }).pipe(Effect.scoped)
  )

  it.effect("inside a handler, events wait until it succeeds, and a failed one commits nothing", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      const event = events.boardCreated({ board, at: "2026-10-18T16:00:00.000Z" })

      const failed = yield* afterSuccess(Effect.andThen(commit(store, event), Effect.fail("refused"))).pipe(Effect.exit)
      const before = yield* boards(store)
      const waited = yield* afterSuccess(Effect.andThen(commit(store, event), boards(store)))

      assert.isTrue(Exit.isFailure(failed))
      assert.lengthOf(before, 0)
      assert.lengthOf(waited, 0)
      assert.lengthOf(yield* boards(store), 1)
    }).pipe(Effect.scoped)
  )

  it.effect("a commit to a store that has shut down is a LiveError", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      yield* store.shutdown()

      const refused = yield* commit(store, events.boardRemoved({ boardId: board.id })).pipe(Effect.flip)

      assert.strictEqual(refused._tag, "LiveError")
    }).pipe(Effect.scoped)
  )
})
