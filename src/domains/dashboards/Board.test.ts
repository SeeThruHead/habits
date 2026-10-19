import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { BoardId } from "../../kernel/Ids.ts"
import { BoardLayout, BoardNotFound, TileKey, defaultLayouts } from "./Board.ts"

describe("dashboards model", () => {
  it("the default boards are valid layouts whose tiles each have their own key and fill whole rows", () => {
    defaultLayouts.forEach((layout) => {
      assert.isTrue(Schema.is(BoardLayout)(layout))
      const keys = layout.tiles.map((tile) => tile.key)
      assert.strictEqual(new Set(keys).size, keys.length)
      assert.strictEqual(layout.tiles.reduce((sum, tile) => sum + tile.span, 0) % 12, 0)
    })
  })

  it("tile keys are short lowercase slugs", () => {
    assert.isTrue(Schema.is(TileKey)("morning-2"))
    assert.isFalse(Schema.is(TileKey)("Morning"))
  })

  it("a missing board explains itself", () => {
    assert.strictEqual(
      new BoardNotFound({ boardId: BoardId.make("01900000-0000-7000-8000-000000000001") }).message,
      "That dashboard doesn't exist"
    )
  })
})
