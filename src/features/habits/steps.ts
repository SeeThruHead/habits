import { Effect } from "effect"
import { Catalogue } from "../../domains/catalogue/Catalogue.ts"
import { withDefaults } from "../../domains/catalogue/Habit.ts"
import type * as Action from "../../framework/Action.ts"
import { Actor } from "../../kernel/Actor.ts"
import { Today } from "../../kernel/Today.ts"
import type { ArchiveHabit, CreateCategory, CreateHabit, ListHabits, UpdateCategory, UpdateHabit } from "./contract.ts"

export const createCategory = Effect.fnUntraced(function* (input: Action.Input<typeof CreateCategory>) {
  const actor = yield* Actor
  const catalogue = yield* Catalogue

  return yield* catalogue.createCategory(actor.userId, input)
})

export const updateCategory = Effect.fnUntraced(function* ({
  categoryId,
  ...fields
}: Action.Input<typeof UpdateCategory>) {
  const actor = yield* Actor
  const catalogue = yield* Catalogue

  return yield* catalogue.updateCategory(actor.userId, categoryId, fields)
})

export const createHabit = Effect.fnUntraced(function* ({
  categoryId,
  name,
  kind,
  ...options
}: Action.Input<typeof CreateHabit>) {
  const actor = yield* Actor
  const catalogue = yield* Catalogue
  const days = yield* Today

  const categories = yield* catalogue.listCategories(actor.userId)
  const hue = categories.find((category) => category.id === categoryId)?.hue ?? "sage"
  const today = yield* days.of(actor.userId)

  return yield* catalogue.createHabit(
    actor.userId,
    withDefaults({ categoryId, name, kind, hue, trackedSince: today }, options)
  )
})

export const updateHabit = Effect.fnUntraced(function* ({ habitId, ...patch }: Action.Input<typeof UpdateHabit>) {
  const actor = yield* Actor
  const catalogue = yield* Catalogue

  return yield* catalogue.updateHabit(actor.userId, habitId, patch)
})

export const archiveHabit = Effect.fnUntraced(function* (input: Action.Input<typeof ArchiveHabit>) {
  const actor = yield* Actor
  const catalogue = yield* Catalogue

  yield* catalogue.archiveHabit(actor.userId, input.habitId)
})

export const listHabits = Effect.fnUntraced(function* (input: Action.Input<typeof ListHabits>) {
  const actor = yield* Actor
  const catalogue = yield* Catalogue

  const categories = yield* catalogue.listCategories(actor.userId)
  const habits = yield* catalogue.listHabits(actor.userId, { includeArchived: input.includeArchived ?? false })

  return { categories, habits }
})
