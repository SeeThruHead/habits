import { Option } from "effect"
import type * as DeskApp from "../app/DeskApp.ts"
import type * as PhoneApp from "../app/PhoneApp.ts"
import type * as Dashboard from "../pages/dashboard/DashboardPage.ts"
import type { Data } from "../pages/dashboard/data.ts"
import type { Category, Habit } from "../pages/habits/habit.ts"
import type * as Habits from "../pages/habits/HabitsPage.ts"
import type * as Progress from "../pages/progress/ProgressPage.ts"
import type * as Settings from "../pages/settings/SettingsPage.ts"
import type * as Today from "../pages/today/TodayPage.ts"
import { lastDays, percent } from "../lib/series.ts"
import type { Weeks } from "../lib/range.ts"
import { defaultAppearance } from "../theme/themes.ts"
import type { Appearance, Look } from "../theme/themes.ts"

const noise = (seed: string, index: number): number => {
  const hashed = [...`${seed}:${index}`].reduce(
    (hash, char) => Math.imul(hash ^ (char.codePointAt(0) ?? 0), 16777619) >>> 0,
    2166136261
  )
  const mixed = Math.imul(hashed ^ (hashed >>> 15), 2246822507) >>> 0

  return ((mixed ^ (mixed >>> 13)) >>> 0) / 4294967296
}

const elapsedDays = 25 * 7 + 1

type Shape = Habit & {
  readonly chance: number
  readonly partial?: boolean
  readonly every?: number
  readonly fading?: boolean
}

const habit = (
  fields: Partial<Shape> & Pick<Shape, "id" | "name" | "category" | "hue" | "slot" | "chance">
): Shape => ({
  kind: "do",
  measure: "check",
  target: 1,
  unit: "",
  perWeek: 7,
  restDays: 0,
  weight: 1,
  streak: false,
  rate: 0,
  ...fields
})

const categories: ReadonlyArray<Category> = [
  { id: "fitness", name: "Fitness", hue: "sage" },
  { id: "health", name: "Health", hue: "sky" },
  { id: "reading", name: "Reading", hue: "clay" },
  { id: "learning", name: "Learning", hue: "plum" },
  { id: "cleaning", name: "Cleaning", hue: "sand" }
]

const shapes: ReadonlyArray<Shape> = [
  habit({
    id: "meditate",
    name: "Meditate",
    category: "health",
    hue: "sky",
    slot: "morning",
    chance: 0.86,
    streak: true
  }),
  habit({ id: "vitamins", name: "Vitamins", category: "health", hue: "sky", slot: "morning", chance: 0.92 }),
  habit({
    id: "stretch",
    name: "Stretch",
    category: "fitness",
    hue: "sage",
    slot: "morning",
    chance: 0.62,
    fading: true
  }),
  habit({
    id: "steps",
    name: "10,000 steps",
    category: "fitness",
    hue: "sage",
    slot: "afternoon",
    chance: 0.72,
    partial: true,
    measure: "health",
    target: 10000,
    unit: "steps",
    weight: 2
  }),
  habit({
    id: "water",
    name: "Water",
    category: "health",
    hue: "sky",
    slot: "afternoon",
    chance: 0.8,
    partial: true,
    measure: "count",
    target: 8,
    unit: "cups"
  }),
  habit({
    id: "gym",
    name: "Gym",
    category: "fitness",
    hue: "sage",
    slot: "evening",
    chance: 0.8,
    every: 2,
    perWeek: 3,
    restDays: 1,
    weight: 2
  }),
  habit({
    id: "read",
    name: "Read 20 minutes",
    category: "reading",
    hue: "clay",
    slot: "evening",
    chance: 0.74,
    streak: true
  }),
  habit({
    id: "japanese",
    name: "Japanese",
    category: "learning",
    hue: "plum",
    slot: "evening",
    chance: 0.3,
    fading: true
  }),
  habit({ id: "kitchen", name: "Tidy kitchen", category: "cleaning", hue: "sand", slot: "evening", chance: 0.66 }),
  habit({
    id: "laundry",
    name: "Laundry",
    category: "cleaning",
    hue: "sand",
    slot: "anytime",
    chance: 0.9,
    every: 7,
    perWeek: 1
  }),
  habit({
    id: "sugar",
    name: "No sugar",
    category: "health",
    hue: "clay",
    slot: "anytime",
    chance: 0.22,
    kind: "avoid"
  }),
  habit({
    id: "doomscroll",
    name: "Doomscrolling",
    category: "learning",
    hue: "plum",
    slot: "anytime",
    chance: 0.4,
    kind: "avoid",
    fading: true
  })
]

const valuesOf = (shape: Shape): ReadonlyArray<number> =>
  Array.from({ length: elapsedDays }, (_, day) => {
    const progress = day / elapsedDays
    const drift = shape.fading === true ? 1.15 - progress * 0.55 : Math.min(1, 0.6 + progress)
    const roll = noise(shape.id, day)
    if (shape.every !== undefined) return day % shape.every === 0 && roll < shape.chance + 0.15 ? 1 : 0
    if (roll > shape.chance * drift) return 0
    if (shape.partial === true) return Math.round((0.4 + noise(`${shape.id}+`, day) * 0.6) * 4) / 4

    return 1
  })

const values = new Map(shapes.map((shape) => [shape.id, valuesOf(shape)]))

const series = (id: string): ReadonlyArray<number> => values.get(id) ?? []

const trailingRun = (list: ReadonlyArray<number>): number => {
  const firstMiss = list.toReversed().findIndex((value) => value < 1)

  return firstMiss === -1 ? list.length : firstMiss
}

export const weekLabels: ReadonlyArray<string> = [
  "Apr 26",
  "May 3",
  "May 10",
  "May 17",
  "May 24",
  "May 31",
  "Jun 7",
  "Jun 14",
  "Jun 21",
  "Jun 28",
  "Jul 5",
  "Jul 12",
  "Jul 19",
  "Jul 26",
  "Aug 2",
  "Aug 9",
  "Aug 16",
  "Aug 23",
  "Aug 30",
  "Sep 6",
  "Sep 13",
  "Sep 20",
  "Sep 27",
  "Oct 4",
  "Oct 11",
  "Oct 18"
]

const todayRow = (shape: Shape, value: number, note: string): Today.Row => ({
  id: shape.id,
  name: shape.name,
  hue: shape.hue,
  kind: shape.kind === "avoid" ? "avoid" : rowKind(shape),
  slot: shape.slot,
  value,
  target: shape.kind === "avoid" ? 0 : shape.target,
  unit: shape.unit,
  note,
  resting: shape.id === "gym"
})

const rowKind = (shape: Shape): Today.RowKind => {
  if (shape.measure === "health") return "measured"
  if (shape.measure === "count") return "count"

  return "check"
}

const todayValues: { readonly [id: string]: readonly [number, string] } = {
  meditate: [1, "12-day streak"],
  vitamins: [1, ""],
  stretch: [0, ""],
  steps: [6240, "From Apple Health"],
  water: [3, ""],
  gym: [0, "Rest day · 2 of 3 this week"],
  read: [0, "5-day streak"],
  japanese: [0, ""],
  kitchen: [0, ""],
  laundry: [0, "Once a week · due by Saturday"],
  sugar: [0, ""],
  doomscroll: [1, ""]
}

export const rows: ReadonlyArray<Today.Row> = shapes.map((shape) => {
  const [value, note] = todayValues[shape.id] ?? [0, ""]

  return todayRow(shape, value, note)
})

export const doneRows: ReadonlyArray<Today.Row> = rows.map((row) => ({
  ...row,
  value: row.kind === "avoid" ? 0 : row.target
}))

export const today = (look: Look, sampleRows: ReadonlyArray<Today.Row> = rows): Today.Model => ({
  look,
  weekday: "Sunday",
  date: "October 18",
  rows: sampleRows,
  press: Option.none()
})

export const progress = (look: Look, weeks: Weeks, expanded: ReadonlyArray<string>): Progress.Model => ({
  look,
  weeks,
  weekLabels,
  elapsedInWeek: 1,
  expanded,
  categories: categories.map((category) => ({
    id: category.id,
    name: category.name,
    hue: category.hue,
    habits: shapes
      .filter((shape) => shape.category === category.id && shape.kind === "do")
      .map((shape) => ({ id: shape.id, name: shape.name, values: series(shape.id) }))
  }))
})

const toHabit = (shape: Shape): Habit => ({
  id: shape.id,
  name: shape.name,
  category: shape.category,
  hue: shape.hue,
  kind: shape.kind,
  measure: shape.measure,
  target: shape.target,
  unit: shape.unit,
  perWeek: shape.perWeek,
  restDays: shape.restDays,
  slot: shape.slot,
  weight: shape.weight,
  streak: shape.streak,
  rate: percent(lastDays(series(shape.id), 28)) / 100
})

export const habits = (look: Look): Habits.Model => ({
  look,
  categories,
  habits: shapes.map(toHabit),
  draft: Option.none()
})

export const settings = (appearance: Appearance = defaultAppearance): Settings.Model => ({
  appearance,
  cutoffHour: 2,
  timeZone: "America/Toronto",
  away: false,
  awayShare: 20,
  skipsLeft: 2,
  reminders: [
    { slot: "morning", on: true, minutes: 480 },
    { slot: "afternoon", on: false, minutes: 780 },
    { slot: "evening", on: true, minutes: 1230 }
  ],
  healthConnected: true,
  tokens: [
    { name: "Claude Code", lastUsed: "today" },
    { name: "Claude Desktop", lastUsed: "3 days ago" }
  ]
})

const steps: ReadonlyArray<number> = series("steps").map((value, day) =>
  Math.round(value * 10400 + noise("steps-raw", day) * 2600 + (value === 0 ? 2200 : 0))
)

export const data: Data = {
  habits: shapes.map((shape) => ({
    id: shape.id,
    name: shape.name,
    category: shape.category,
    hue: shape.hue,
    slot: shape.slot,
    kind: shape.kind,
    values: series(shape.id),
    streak: shape.kind === "do" ? trailingRun(series(shape.id).slice(0, -1)) : 0,
    perWeek: shape.perWeek,
    doneThisWeek: (series(shape.id).at(-1) ?? 0) >= 1 ? 1 : 0,
    doneToday: (todayValues[shape.id]?.[0] ?? 0) >= shape.target
  })),
  categories,
  groups: [
    {
      id: "morning-routine",
      name: "Morning routine",
      rule: "All three before noon counts as a full day.",
      hue: "sky",
      members: ["meditate", "vitamins", "stretch"]
    },
    {
      id: "body",
      name: "Body",
      rule: "Move every day. Any one of these counts.",
      hue: "sage",
      members: ["steps", "gym", "stretch"]
    },
    {
      id: "home",
      name: "Home reset",
      rule: "Kitchen every evening, laundry once a week.",
      hue: "sand",
      members: ["kitchen", "laundry"]
    }
  ],
  steps,
  weekLabels,
  elapsedInWeek: 1,
  dateLabel: "Sunday, October 18"
}

export const boards: ReadonlyArray<Dashboard.Board> = [
  {
    id: "overview",
    name: "Overview",
    tiles: [
      { id: "score", kind: "score", span: 8, ref: "" },
      { id: "today", kind: "today", span: 4, ref: "" },
      { id: "lanes", kind: "lanes", span: 8, ref: "" },
      { id: "attention", kind: "attention", span: 4, ref: "" },
      { id: "steps", kind: "steps", span: 6, ref: "" },
      { id: "slips", kind: "slips", span: 6, ref: "" },
      { id: "streaks", kind: "streaks", span: 6, ref: "" },
      { id: "targets", kind: "targets", span: 6, ref: "" }
    ]
  },
  {
    id: "time",
    name: "By time of day",
    tiles: [
      { id: "morning", kind: "slot", span: 4, ref: "morning" },
      { id: "afternoon", kind: "slot", span: 4, ref: "afternoon" },
      { id: "evening", kind: "slot", span: 4, ref: "evening" },
      { id: "today", kind: "today", span: 4, ref: "" },
      { id: "lanes", kind: "lanes", span: 8, ref: "" }
    ]
  },
  {
    id: "groups",
    name: "By group",
    tiles: [
      { id: "morning-routine", kind: "group", span: 4, ref: "morning-routine" },
      { id: "body", kind: "group", span: 4, ref: "body" },
      { id: "home", kind: "group", span: 4, ref: "home" },
      { id: "score", kind: "score", span: 8, ref: "" },
      { id: "attention", kind: "attention", span: 4, ref: "" }
    ]
  }
]

export const dashboard = (look: Look, board = "overview"): Dashboard.Model => ({
  look,
  weeks: 12,
  boards,
  board,
  editing: false,
  adding: false,
  data
})

export const phoneApp = (appearance: Appearance): PhoneApp.Model => ({
  tab: "today",
  today: today(appearance.look),
  progress: progress(appearance.look, 4, []),
  habits: habits(appearance.look),
  settings: settings(appearance)
})

export const deskApp = (appearance: Appearance, board = "overview"): DeskApp.Model => ({
  page: "board",
  today: today(appearance.look),
  dashboard: dashboard(appearance.look, board),
  habits: habits(appearance.look),
  settings: settings(appearance)
})
