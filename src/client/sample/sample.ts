import { DateTime } from "effect"
import { CategoryName } from "../../domains/catalogue/Category.ts"
import { HabitName, PerWeek, RestDays, Target, Unit, Weight } from "../../domains/catalogue/Habit.ts"
import type { Category } from "../../domains/catalogue/Category.ts"
import type { Habit, HabitKind, Measure, Slot } from "../../domains/catalogue/Habit.ts"
import type { Hue } from "../../domains/catalogue/Hue.ts"
import { BoardName, TileKey, TileRef, defaultLayouts } from "../../domains/dashboards/Board.ts"
import type { Board } from "../../domains/dashboards/Board.ts"
import { DisplayName, Username } from "../../domains/identity/Account.ts"
import { ApiTokenName } from "../../domains/identity/ApiToken.ts"
import { defaultPreferences } from "../../domains/identity/Preferences.ts"
import { VapidPublicKey } from "../../domains/notifications/Push.ts"
import type { Appearance } from "../../domains/identity/Preferences.ts"
import { Count } from "../../domains/tracking/DayCount.ts"
import type { DayCount } from "../../domains/tracking/DayCount.ts"
import { Day, addDays } from "../../kernel/Day.ts"
import { ApiTokenId, BoardId, CategoryId, HabitId, UserId } from "../../kernel/Ids.ts"
import type { Data } from "../app/model.ts"

export const today = Day.make("2026-10-18")

const from = addDays(today, -182)

const uuid = (prefix: string, index: number) =>
  `01900000-0000-7000-8000-${prefix}${String(index).padStart(12 - prefix.length, "0")}`

const noise = (seed: string, index: number): number => {
  const hashed = [...`${seed}:${index}`].reduce(
    (hash, char) => Math.imul(hash ^ (char.codePointAt(0) ?? 0), 16777619) >>> 0,
    2166136261
  )
  const mixed = Math.imul(hashed ^ (hashed >>> 15), 2246822507) >>> 0

  return ((mixed ^ (mixed >>> 13)) >>> 0) / 4294967296
}

const category = (index: number, name: string, hue: Hue): Category => ({
  id: CategoryId.make(uuid("c", index)),
  name: CategoryName.make(name),
  hue
})

export const categories: ReadonlyArray<Category> = [
  category(1, "Fitness", "sage"),
  category(2, "Health", "sky"),
  category(3, "Reading", "clay"),
  category(4, "Learning", "plum"),
  category(5, "Cleaning", "sand")
]

type Spec = {
  readonly name: string
  readonly category: number
  readonly slot: Slot
  readonly chance: number
  readonly kind?: HabitKind
  readonly measure?: Measure
  readonly target?: number
  readonly unit?: string
  readonly perWeek?: number
  readonly restDays?: number
  readonly weight?: number
  readonly streak?: boolean
  readonly fading?: boolean
}

const specs: ReadonlyArray<Spec> = [
  { name: "Meditate", category: 2, slot: "morning", chance: 0.86, streak: true },
  { name: "Vitamins", category: 2, slot: "morning", chance: 0.92 },
  { name: "Stretch", category: 1, slot: "morning", chance: 0.62, fading: true },
  {
    name: "10,000 steps",
    category: 1,
    slot: "afternoon",
    chance: 0.75,
    measure: "health",
    target: 10000,
    unit: "steps",
    weight: 2
  },
  { name: "Water", category: 2, slot: "afternoon", chance: 0.8, measure: "count", target: 8, unit: "cups" },
  { name: "Gym", category: 1, slot: "evening", chance: 0.8, perWeek: 3, restDays: 1, weight: 2 },
  { name: "Read 20 minutes", category: 3, slot: "evening", chance: 0.74, streak: true },
  { name: "Japanese", category: 4, slot: "evening", chance: 0.3, fading: true },
  { name: "Tidy kitchen", category: 5, slot: "evening", chance: 0.66 },
  { name: "Laundry", category: 5, slot: "anytime", chance: 0.14, perWeek: 1 },
  { name: "No sugar", category: 2, slot: "anytime", chance: 0.22, kind: "avoid" },
  { name: "Doomscrolling", category: 4, slot: "anytime", chance: 0.4, kind: "avoid", fading: true }
]

const habitOf = (spec: Spec, index: number): Habit => {
  const owner = categories[spec.category - 1] ?? categories[0]

  return {
    id: HabitId.make(uuid("a", index + 1)),
    categoryId: owner?.id ?? CategoryId.make(uuid("c", 1)),
    name: HabitName.make(spec.name),
    kind: spec.kind ?? "do",
    measure: spec.measure ?? "check",
    target: Target.make(spec.target ?? 1),
    unit: Unit.make(spec.unit ?? ""),
    perWeek: PerWeek.make(spec.perWeek ?? 7),
    restDays: RestDays.make(spec.restDays ?? 0),
    makeUp: true,
    slot: spec.slot,
    weight: Weight.make(spec.weight ?? 1),
    streak: spec.streak ?? false,
    hue: owner?.hue ?? "sage",
    trackedSince: from,
    archived: false
  }
}

export const habits: ReadonlyArray<Habit> = specs.map(habitOf)

const countFor = (spec: Spec, habit: Habit, offset: number): number => {
  const progress = offset / 182
  const drift = spec.fading === true ? 1.15 - progress * 0.55 : Math.min(1, 0.6 + progress)
  const roll = noise(habit.name, offset)
  if (roll > spec.chance * drift) return 0
  if (habit.measure === "health") return Math.round((0.55 + noise(`${habit.name}+`, offset) * 0.7) * habit.target)
  if (habit.measure === "count") return Math.max(1, Math.round(noise(`${habit.name}+`, offset) * habit.target))

  return 1
}

const todayOverrides: { readonly [name: string]: number } = {
  Meditate: 1,
  Vitamins: 1,
  Stretch: 0,
  "10,000 steps": 6240,
  Water: 3,
  Gym: 0,
  "Read 20 minutes": 0,
  Japanese: 0,
  "Tidy kitchen": 0,
  Laundry: 0,
  "No sugar": 0,
  Doomscrolling: 1
}

const pastCount = (index: number, habit: Habit, offset: number): number => {
  const spec = specs[index]

  return spec === undefined ? 0 : countFor(spec, habit, offset)
}

const countsOf = (todayCounts: (habit: Habit) => number): ReadonlyArray<DayCount> =>
  habits.flatMap((habit, index) =>
    Array.from({ length: 183 }, (_, offset) => {
      const day = addDays(from, offset)
      const count = day === today ? todayCounts(habit) : pastCount(index, habit, offset)

      return count === 0 ? [] : [{ habitId: habit.id, day, count: Count.make(count) }]
    }).flat()
  )

const board = (index: number, layout: (typeof defaultLayouts)[number]): Board => ({
  id: BoardId.make(uuid("b", index)),
  ...layout
})

export const boards: ReadonlyArray<Board> = [
  ...defaultLayouts.map((layout, index) => board(index + 1, layout)),
  board(3, {
    name: BoardName.make("Evenings"),
    tiles: [
      { key: TileKey.make("evening"), kind: "slot", span: 6, ref: TileRef.make("evening") },
      { key: TileKey.make("slips"), kind: "slips", span: 6, ref: TileRef.make("") }
    ]
  })
]

export const data = (
  appearance: Appearance = defaultPreferences.appearance,
  todayCounts: (habit: Habit) => number = (habit) => todayOverrides[habit.name] ?? 0
): Data => ({
  profile: {
    profile: {
      userId: UserId.make(uuid("e", 1)),
      displayName: DisplayName.make("Shane"),
      username: Username.make("shane"),
      preferences: { ...defaultPreferences, appearance }
    },
    today,
    pushKey: VapidPublicKey.make(
      "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U"
    ),
    tokens: [
      {
        id: ApiTokenId.make(uuid("d", 1)),
        name: ApiTokenName.make("Claude Code"),
        createdAt: DateTime.makeUnsafe("2026-10-01T12:00:00Z")
      }
    ]
  },
  catalogue: { categories, habits },
  counts: { today, from, to: today, counts: countsOf(todayCounts) },
  boards
})

export const allDone = (appearance: Appearance) =>
  data(appearance, (habit) => (habit.kind === "avoid" ? 0 : habit.target))

export const empty = (appearance: Appearance): Data => ({
  ...data(appearance),
  catalogue: { categories: [], habits: [] },
  counts: { today, from, to: today, counts: [] }
})
