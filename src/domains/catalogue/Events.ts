import { Events, State } from "@livestore/livestore"
import { Schema } from "effect"
import { HabitId } from "../../kernel/Ids.ts"
import { Category } from "./Category.ts"
import { Habit, HabitPatch } from "./Habit.ts"
import type { Habit as HabitValue } from "./Habit.ts"

const { text, integer } = State.SQLite

export const tables = {
  categories: State.SQLite.table({
    name: "catalogue_categories",
    columns: {
      id: text({ primaryKey: true }),
      name: text(),
      hue: text(),
      created_at: text(),
      archived_at: text({ nullable: true })
    }
  }),
  habits: State.SQLite.table({
    name: "catalogue_habits",
    columns: {
      id: text({ primaryKey: true }),
      category_id: text(),
      name: text(),
      kind: text(),
      measure: text(),
      target: integer(),
      unit: text(),
      per_week: integer(),
      rest_days: integer(),
      slot: text(),
      weight: integer(),
      streak: integer(),
      make_up: integer(),
      hue: text(),
      tracked_since: text(),
      created_at: text(),
      archived_at: text({ nullable: true })
    }
  })
}

export const events = {
  categoryCreated: Events.synced({
    name: "v1.CategoryCreated",
    schema: Schema.Struct({ category: Category, createdAt: Schema.String })
  }),
  categoryUpdated: Events.synced({ name: "v1.CategoryUpdated", schema: Schema.Struct({ category: Category }) }),
  habitCreated: Events.synced({
    name: "v1.HabitCreated",
    schema: Schema.Struct({ habit: Habit, createdAt: Schema.String })
  }),
  habitUpdated: Events.synced({
    name: "v1.HabitUpdated",
    schema: Schema.Struct({ habitId: HabitId, patch: HabitPatch })
  }),
  habitArchived: Events.synced({
    name: "v1.HabitArchived",
    schema: Schema.Struct({ habitId: HabitId, archivedAt: Schema.String })
  })
}

const flag = (value: boolean): number => (value ? 1 : 0)

const habitRow = (habit: HabitValue, createdAt: string) => ({
  id: habit.id,
  category_id: habit.categoryId,
  name: habit.name,
  kind: habit.kind,
  measure: habit.measure,
  target: habit.target,
  unit: habit.unit,
  per_week: habit.perWeek,
  rest_days: habit.restDays,
  slot: habit.slot,
  weight: habit.weight,
  streak: flag(habit.streak),
  make_up: flag(habit.makeUp),
  hue: habit.hue,
  tracked_since: habit.trackedSince,
  created_at: createdAt
})

export const patchColumns = (patch: HabitPatch) => ({
  ...(patch.categoryId === undefined ? {} : { category_id: patch.categoryId }),
  ...(patch.name === undefined ? {} : { name: patch.name }),
  ...(patch.kind === undefined ? {} : { kind: patch.kind }),
  ...(patch.measure === undefined ? {} : { measure: patch.measure }),
  ...(patch.target === undefined ? {} : { target: patch.target }),
  ...(patch.unit === undefined ? {} : { unit: patch.unit }),
  ...(patch.perWeek === undefined ? {} : { per_week: patch.perWeek }),
  ...(patch.restDays === undefined ? {} : { rest_days: patch.restDays }),
  ...(patch.slot === undefined ? {} : { slot: patch.slot }),
  ...(patch.weight === undefined ? {} : { weight: patch.weight }),
  ...(patch.streak === undefined ? {} : { streak: flag(patch.streak) }),
  ...(patch.makeUp === undefined ? {} : { make_up: flag(patch.makeUp) }),
  ...(patch.hue === undefined ? {} : { hue: patch.hue }),
  ...(patch.trackedSince === undefined ? {} : { tracked_since: patch.trackedSince })
})

const isEmpty = (columns: object): boolean => Object.keys(columns).length === 0

export const materializers = State.SQLite.materializers(events, {
  "v1.CategoryCreated": ({ category, createdAt }) =>
    tables.categories.insert({ id: category.id, name: category.name, hue: category.hue, created_at: createdAt }),
  "v1.CategoryUpdated": ({ category }) =>
    tables.categories.update({ name: category.name, hue: category.hue }).where({ id: category.id }),
  "v1.HabitCreated": ({ habit, createdAt }) => tables.habits.insert(habitRow(habit, createdAt)),
  "v1.HabitUpdated": ({ habitId, patch }) => {
    const columns = patchColumns(patch)

    return isEmpty(columns) ? [] : tables.habits.update(columns).where({ id: habitId })
  },
  "v1.HabitArchived": ({ habitId, archivedAt }) =>
    tables.habits.update({ archived_at: archivedAt }).where({ id: habitId, archived_at: null })
})
