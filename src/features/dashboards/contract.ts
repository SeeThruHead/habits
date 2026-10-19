import { Schema } from "effect"
import { Board, BoardName, BoardNotFound, Tile } from "../../domains/dashboards/model.ts"
import * as Action from "../../framework/Action.ts"
import { BoardId } from "../../kernel/Ids.ts"

export const ListBoards = Action.query("ListBoards", {
  description: "List the desktop dashboards and their tiles, in order. Pass boardId for just one.",
  input: { boardId: Schema.optionalKey(BoardId) },
  success: Schema.Array(Board),
  error: Schema.Never
})

export const CreateBoard = Action.command("CreateBoard", {
  description: "Create a dashboard. Tiles default to none.",
  input: { name: BoardName, tiles: Schema.optionalKey(Schema.Array(Tile)) },
  success: Board,
  error: Schema.Never
})

export const SaveBoard = Action.command("SaveBoard", {
  description: "Replace a dashboard's name and tiles.",
  input: { boardId: BoardId, name: BoardName, tiles: Schema.Array(Tile) },
  success: Board,
  error: BoardNotFound
})

export const DeleteBoard = Action.command("DeleteBoard", {
  description: "Delete a dashboard.",
  input: { boardId: BoardId },
  success: Schema.Void,
  error: BoardNotFound
})
