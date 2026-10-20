import { assert, describe, it } from "@effect/vitest"
import { Effect, Exit, Layer } from "effect"
import { atNow, Infrastructure, breakStoreTable } from "../../../test/support.ts"
import { BoardId, UserId } from "../../kernel/Ids.ts"
import { Dashboards } from "./Dashboards.ts"
import { BoardName, TileKey, TileRef, defaultLayouts } from "./Board.ts"

const TestLayer = Dashboards.layer.pipe(Layer.provideMerge(Infrastructure))

const userId = UserId.make("01900000-0000-7000-8000-0000000000aa")
const other = UserId.make("01900000-0000-7000-8000-0000000000bb")
const missing = BoardId.make("01900000-0000-7000-8000-0000000000ee")

describe("Dashboards", () => {
  it.effect("seeds the default boards once", () =>
    Effect.gen(function* () {
      yield* atNow
      const dashboards = yield* Dashboards

      const seeded = yield* dashboards.seedDefaults(userId)
      const again = yield* dashboards.seedDefaults(userId)

      assert.deepStrictEqual(
        seeded.map((board) => board.name),
        defaultLayouts.map((layout) => layout.name)
      )
      assert.deepStrictEqual(again, seeded)
      assert.lengthOf(yield* dashboards.list(other), 0)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("creates boards at the end and saves their tiles", () =>
    Effect.gen(function* () {
      yield* atNow
      const dashboards = yield* Dashboards
      yield* dashboards.seedDefaults(userId)

      const mine = yield* dashboards.create(userId, { name: BoardName.make("Mine"), tiles: [] })
      const saved = yield* dashboards.save(userId, {
        ...mine,
        name: BoardName.make("Evenings"),
        tiles: [{ key: TileKey.make("evening"), kind: "slot", span: 6, ref: TileRef.make("evening") }]
      })
      const boards = yield* dashboards.list(userId)

      assert.deepStrictEqual(boards.at(-1), saved)
      assert.lengthOf(boards, defaultLayouts.length + 1)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("removes boards and refuses ones that don't exist", () =>
    Effect.gen(function* () {
      yield* atNow
      const dashboards = yield* Dashboards
      const [first] = yield* dashboards.seedDefaults(userId)
      if (first === undefined) return assert.fail("no default board")

      yield* dashboards.remove(userId, first.id)

      assert.lengthOf(yield* dashboards.list(userId), defaultLayouts.length - 1)
      assert.strictEqual((yield* dashboards.remove(userId, first.id).pipe(Effect.flip))._tag, "BoardNotFound")
      const error = yield* dashboards.save(userId, { ...first, id: missing }).pipe(Effect.flip)
      assert.strictEqual(error._tag, "BoardNotFound")
      assert.isString(error.message)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("repository failures surface as defects", () =>
    Effect.gen(function* () {
      yield* atNow
      const dashboards = yield* Dashboards
      yield* breakStoreTable(userId, "dashboards_boards")

      assert.isTrue(Exit.hasDies(yield* dashboards.list(userId).pipe(Effect.exit)))
    }).pipe(Effect.provide(TestLayer))
  )
})
