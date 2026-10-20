import { Events, State } from "@livestore/livestore"
import { Schema } from "effect"
import { BoardId } from "../../kernel/Ids.ts"
import { Board, Tile } from "./Board.ts"

const { text, integer } = State.SQLite

export const tables = {
  boards: State.SQLite.table({
    name: "dashboards_boards",
    columns: {
      id: text({ primaryKey: true }),
      name: text(),
      position: integer(),
      tiles: text(),
      created_at: text(),
      updated_at: text()
    }
  })
}

export const events = {
  boardCreated: Events.synced({ name: "v1.BoardCreated", schema: Schema.Struct({ board: Board, at: Schema.String }) }),
  boardSaved: Events.synced({ name: "v1.BoardSaved", schema: Schema.Struct({ board: Board, at: Schema.String }) }),
  boardRemoved: Events.synced({ name: "v1.BoardRemoved", schema: Schema.Struct({ boardId: BoardId }) })
}

const tilesJson = Schema.encodeSync(Schema.fromJsonString(Schema.Array(Tile)))

const Next = Schema.Array(Schema.Struct({ next: Schema.Int }))

type Query = (args: { readonly query: string; readonly bindValues: { readonly [key: string]: string } }) => unknown

const nextPosition = (query: Query): number =>
  Schema.decodeUnknownSync(Next)(
    query({ query: "SELECT COALESCE(MAX(position) + 1, 0) AS next FROM dashboards_boards", bindValues: {} })
  )[0]?.next ?? 0

export const materializers = State.SQLite.materializers(events, {
  "v1.BoardCreated": ({ board, at }, { query }) =>
    tables.boards.insert({
      id: board.id,
      name: board.name,
      position: nextPosition(query),
      tiles: tilesJson(board.tiles),
      created_at: at,
      updated_at: at
    }),
  "v1.BoardSaved": ({ board, at }) =>
    tables.boards.update({ name: board.name, tiles: tilesJson(board.tiles), updated_at: at }).where({ id: board.id }),
  "v1.BoardRemoved": ({ boardId }) => tables.boards.delete().where({ id: boardId })
})
