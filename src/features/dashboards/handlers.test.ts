import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { asActor, atNow, signedIn, TestServices } from "../../../test/support.ts"
import { BoardName } from "../../domains/dashboards/model.ts"
import { BoardId } from "../../kernel/Ids.ts"
import { createBoard, deleteBoard, listBoards, saveBoard } from "./handlers.ts"

describe("dashboard handlers", () => {
  it.effect("create, list, save and delete boards", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)

      const empty = yield* createBoard.run({ name: BoardName.make("Mine") }).pipe(run)
      const second = yield* createBoard.run({ name: BoardName.make("Other"), tiles: empty.tiles }).pipe(run)
      const saved = yield* saveBoard.run({ boardId: empty.id, name: BoardName.make("Renamed"), tiles: [] }).pipe(run)
      const one = yield* listBoards.run({ boardId: empty.id }).pipe(run)
      yield* deleteBoard.run({ boardId: second.id }).pipe(run)
      const all = yield* listBoards.run({}).pipe(run)
      const missing = yield* deleteBoard
        .run({ boardId: BoardId.make("01900000-0000-7000-8000-0000000000ee") })
        .pipe(run, Effect.flip)

      assert.lengthOf(empty.tiles, 0)
      assert.deepStrictEqual(one, [saved])
      assert.deepStrictEqual(all, [saved])
      assert.strictEqual(missing._tag, "BoardNotFound")
    }).pipe(Effect.provide(TestServices))
  )
})
