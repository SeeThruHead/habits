import { Effect } from "effect"
import { Dashboards } from "../../domains/dashboards/Dashboards.ts"
import * as Handler from "../../framework/Handler.ts"
import { Actor } from "../../kernel/Actor.ts"
import { CreateBoard, DeleteBoard, ListBoards, SaveBoard } from "./contract.ts"

export const listBoards = Handler.make(
  ListBoards,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const dashboards = yield* Dashboards

    const boards = yield* dashboards.list(actor.userId)

    return input.boardId === undefined ? boards : boards.filter((board) => board.id === input.boardId)
  })
)

export const createBoard = Handler.make(
  CreateBoard,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const dashboards = yield* Dashboards

    return yield* dashboards.create(actor.userId, { name: input.name, tiles: input.tiles ?? [] })
  })
)

export const saveBoard = Handler.make(
  SaveBoard,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const dashboards = yield* Dashboards

    return yield* dashboards.save(actor.userId, { id: input.boardId, name: input.name, tiles: input.tiles })
  })
)

export const deleteBoard = Handler.make(
  DeleteBoard,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const dashboards = yield* Dashboards

    yield* dashboards.remove(actor.userId, input.boardId)
  })
)
