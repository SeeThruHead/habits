import { isAfter } from "../../kernel/Day.ts"
import type { Day } from "../../kernel/Day.ts"

export type Press = "log" | "undo"

export const isFuture = (forDay: Day, today: Day): boolean => isAfter(forDay, today)

export const canLog = (count: number, limit: number): boolean => count < limit

export const canUndo = (count: number): boolean => count > 0

export const allows = (press: Press, count: number, limit: number): boolean =>
  press === "undo" ? canUndo(count) : canLog(count, limit)

export const holdOnAvoided = (count: number): Press => (canUndo(count) ? "undo" : "log")
