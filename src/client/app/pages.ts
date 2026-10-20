import type { Page } from "./model.ts"

type DeskGroup = "Do" | "Manage"

type Entry = { readonly page: Page; readonly label: string; readonly desk: DeskGroup | null }

export const pages: ReadonlyArray<Entry> = [
  { page: "today", label: "Today", desk: "Do" },
  { page: "progress", label: "Progress", desk: null },
  { page: "habits", label: "Habits", desk: "Manage" },
  { page: "settings", label: "Settings", desk: "Manage" }
]

export const phoneTabs = pages.map((entry) => ({ value: entry.page, label: entry.label }))

export const deskItems = (group: DeskGroup) =>
  pages.filter((entry) => entry.desk === group).map((entry) => ({ value: entry.page, label: entry.label }))

export const deskPageOf = (value: string): Page | undefined =>
  pages.find((entry) => entry.desk !== null && entry.page === value)?.page
