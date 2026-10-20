import { Effect } from "effect"
import { Dashboards } from "../../domains/dashboards/Dashboards.ts"
import type * as Action from "../../framework/Action.ts"
import { Actor } from "../../kernel/Actor.ts"
import type { CreateBoard, DeleteBoard, ListBoards, SaveBoard } from "./contract.ts"

export const listBoards = Effect.fnUntraced(function* (input: Action.Input<typeof ListBoards>) {
  const actor = yield* Actor
  const dashboards = yield* Dashboards

  const boards = yield* dashboards.list(actor.userId)

  return input.boardId === undefined ? boards : boards.filter((board) => board.id === input.boardId)
})

export const createBoard = Effect.fnUntraced(function* (input: Action.Input<typeof CreateBoard>) {
  const actor = yield* Actor
  const dashboards = yield* Dashboards

  return yield* dashboards.create(actor.userId, { name: input.name, tiles: input.tiles ?? [] })
})

export const saveBoard = Effect.fnUntraced(function* (input: Action.Input<typeof SaveBoard>) {
  const actor = yield* Actor
  const dashboards = yield* Dashboards

  return yield* dashboards.save(actor.userId, { id: input.boardId, name: input.name, tiles: input.tiles })
})

export const deleteBoard = Effect.fnUntraced(function* (input: Action.Input<typeof DeleteBoard>) {
  const actor = yield* Actor
  const dashboards = yield* Dashboards

  yield* dashboards.remove(actor.userId, input.boardId)
})
