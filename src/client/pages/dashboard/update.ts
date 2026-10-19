import { Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import { Board, Span, Tile, TileKey, TileKind, TileRef } from "../../../domains/dashboards/model.ts"
import { HabitId } from "../../../kernel/Ids.ts"
import { Weeks } from "../../lib/range.ts"

export const Model = Schema.Struct({ weeks: Weeks, editing: Schema.Boolean, adding: Schema.Boolean })
export type Model = typeof Model.Type

export const initial: Model = { weeks: 12, editing: false, adding: false }

export const Message = defineMessageUnion({
  ChoseWeeks: { weeks: Weeks },
  ToggledEditing: {},
  ToggledAdding: {},
  RemovedTile: { key: TileKey },
  ResizedTile: { key: TileKey },
  MovedTile: { key: TileKey, by: Schema.Int },
  AddedTile: { kind: TileKind, ref: TileRef },
  ToggledToday: { id: HabitId, done: Schema.Boolean }
})
export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  SaveBoard: { board: Board },
  Logged: { id: HabitId },
  Undone: { id: HabitId }
})
export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

const nextSpan: { readonly [span in Span]: Span } = { 4: 6, 6: 8, 8: 12, 12: 4 }

const defaultSpan: { readonly [kind in TileKind]: Span } = {
  score: 8,
  today: 4,
  lanes: 8,
  streaks: 4,
  attention: 4,
  targets: 4,
  steps: 6,
  slips: 6,
  slot: 4
}

export const moved = (tiles: ReadonlyArray<Tile>, key: TileKey, by: number): ReadonlyArray<Tile> => {
  const from = tiles.findIndex((tile) => tile.key === key)
  const tile = tiles[from]
  if (tile === undefined) return tiles
  const to = Math.min(tiles.length - 1, Math.max(0, from + by))
  const without = tiles.filter((other) => other.key !== key)

  return [...without.slice(0, to), tile, ...without.slice(to)]
}

export const freshKey = (tiles: ReadonlyArray<Tile>, kind: TileKind, ref: TileRef): TileKey => {
  const base = [kind, ref].filter((part) => part !== "").join("-")
  const taken = new Set(tiles.map((tile) => tile.key))
  const suffix = Array.from({ length: tiles.length + 1 }, (_, index) => index + 1).find(
    (index) => !taken.has(TileKey.make(`${base}-${index}`))
  )

  return TileKey.make(`${base}-${suffix ?? tiles.length + 1}`)
}

const added = (tiles: ReadonlyArray<Tile>, kind: TileKind, ref: TileRef): ReadonlyArray<Tile> => [
  ...tiles,
  { key: freshKey(tiles, kind, ref), kind, ref, span: defaultSpan[kind] }
]

const save = (model: Model, board: Board, tiles: ReadonlyArray<Tile>): Return => ({
  model,
  outMessage: OutMessage.SaveBoard({ board: { ...board, tiles } })
})

export const update = (model: Model, message: Message, board: Board): Return =>
  Message.match<Return>(message, {
    ChoseWeeks: ({ weeks }) => ({ model: { ...model, weeks } }),
    ToggledEditing: () => ({ model: { ...model, editing: !model.editing, adding: false } }),
    ToggledAdding: () => ({ model: { ...model, adding: !model.adding } }),
    RemovedTile: ({ key }) =>
      save(
        model,
        board,
        board.tiles.filter((tile) => tile.key !== key)
      ),
    ResizedTile: ({ key }) =>
      save(
        model,
        board,
        board.tiles.map((tile) => (tile.key === key ? { ...tile, span: nextSpan[tile.span] } : tile))
      ),
    MovedTile: ({ key, by }) => save(model, board, moved(board.tiles, key, by)),
    AddedTile: ({ kind, ref }) => save({ ...model, adding: false }, board, added(board.tiles, kind, ref)),
    ToggledToday: ({ id, done }) => ({
      model,
      outMessage: done ? OutMessage.Undone({ id }) : OutMessage.Logged({ id })
    })
  })
