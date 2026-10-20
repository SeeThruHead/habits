import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { freshStore, rows } from "../../../test/live.ts"
import { BoardId } from "../../kernel/Ids.ts"
import { BoardName, defaultLayouts } from "./Board.ts"
import { events } from "./Events.ts"

const first = BoardId.make("01900000-0000-7000-8000-0000000000b1")
const second = BoardId.make("01900000-0000-7000-8000-0000000000b2")
const at = "2026-10-18T16:00:00.000Z"
const layout = defaultLayouts[0] ?? { name: BoardName.make("Overview"), tiles: [] }

describe("dashboards events", () => {
  it.effect("boards are placed in order, saved in place and removed", () =>
    Effect.gen(function* () {
      const store = yield* freshStore

      store.commit(
        events.boardCreated({ board: { id: first, ...layout }, at }),
        events.boardCreated({ board: { id: second, ...layout }, at }),
        events.boardSaved({ board: { id: second, name: BoardName.make("Mine"), tiles: [] }, at }),
        events.boardRemoved({ boardId: first })
      )

      assert.deepStrictEqual(rows(store, "SELECT id, name, position, tiles FROM dashboards_boards"), [
        { id: second, name: "Mine", position: 1, tiles: "[]" }
      ])
    }).pipe(Effect.scoped)
  )
})
