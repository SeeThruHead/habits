import * as Handler from "../../framework/Handler.ts"
import { CreateBoard, DeleteBoard, ListBoards, SaveBoard } from "./contract.ts"
import * as Steps from "./steps.ts"

export const listBoards = Handler.make(ListBoards, Steps.listBoards)

export const createBoard = Handler.make(CreateBoard, Steps.createBoard)

export const saveBoard = Handler.make(SaveBoard, Steps.saveBoard)

export const deleteBoard = Handler.make(DeleteBoard, Steps.deleteBoard)
