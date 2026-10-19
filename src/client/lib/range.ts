import { Schema } from "effect"

export const Weeks = Schema.Literals([4, 12, 26])
export type Weeks = typeof Weeks.Type

export const weekOptions: ReadonlyArray<{ readonly value: Weeks; readonly label: string }> = [
  { value: 4, label: "4w" },
  { value: 12, label: "12w" },
  { value: 26, label: "26w" }
]
