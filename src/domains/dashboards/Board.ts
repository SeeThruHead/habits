import { BoardId } from "../../kernel/Ids.ts"
import { Schema } from "effect"

export const BoardName = Schema.String.check(Schema.isTrimmed(), Schema.isNonEmpty(), Schema.isMaxLength(60)).pipe(
  Schema.brand("BoardName")
)

export type BoardName = typeof BoardName.Type

export const TileKind = Schema.Literals([
  "score",
  "today",
  "lanes",
  "streaks",
  "attention",
  "targets",
  "steps",
  "slips",
  "slot"
])

export type TileKind = typeof TileKind.Type

export const Span = Schema.Literals([4, 6, 8, 12])

export type Span = typeof Span.Type

export const TileKey = Schema.String.check(Schema.isPattern(/^[a-z0-9-]{1,64}$/)).pipe(Schema.brand("TileKey"))

export type TileKey = typeof TileKey.Type

export const TileRef = Schema.String.check(Schema.isMaxLength(64)).pipe(Schema.brand("TileRef"))

export type TileRef = typeof TileRef.Type

export const Tile = Schema.Struct({ key: TileKey, kind: TileKind, span: Span, ref: TileRef })

export type Tile = typeof Tile.Type

export const BoardLayout = Schema.Struct({ name: BoardName, tiles: Schema.Array(Tile).check(Schema.isMaxLength(40)) })

export type BoardLayout = typeof BoardLayout.Type

export const Board = Schema.Struct({ id: BoardId, ...BoardLayout.fields })

export type Board = typeof Board.Type

export class BoardNotFound extends Schema.TaggedError<BoardNotFound, { readonly brand: unique symbol }>()(
  "BoardNotFound",
  { boardId: BoardId }
) {
  override get message() {
    return "That dashboard doesn't exist"
  }
}

const tile = (key: string, kind: TileKind, span: Span, ref = ""): Tile => ({
  key: TileKey.make(key),
  kind,
  span,
  ref: TileRef.make(ref)
})

export const defaultLayouts: ReadonlyArray<BoardLayout> = [
  {
    name: BoardName.make("Overview"),
    tiles: [
      tile("score", "score", 8),
      tile("today", "today", 4),
      tile("lanes", "lanes", 8),
      tile("attention", "attention", 4),
      tile("streaks", "streaks", 6),
      tile("targets", "targets", 6),
      tile("slips", "slips", 6),
      tile("steps", "steps", 6)
    ]
  },
  {
    name: BoardName.make("By time of day"),
    tiles: [
      tile("morning", "slot", 4, "morning"),
      tile("afternoon", "slot", 4, "afternoon"),
      tile("evening", "slot", 4, "evening"),
      tile("today", "today", 4),
      tile("lanes", "lanes", 8)
    ]
  }
]
