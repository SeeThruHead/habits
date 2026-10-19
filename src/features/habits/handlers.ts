import { Effect } from "effect"
import { Catalogue } from "../../domains/catalogue/Catalogue.ts"
import { configOf, withDefaults } from "../../domains/catalogue/Habit.ts"
import { Identity } from "../../domains/identity/Identity.ts"
import * as Handler from "../../framework/Handler.ts"
import { Actor } from "../../kernel/Actor.ts"
import { ArchiveHabit, CreateCategory, CreateHabit, ListHabits, UpdateCategory, UpdateHabit } from "./contract.ts"

export const createCategory = Handler.make(
  CreateCategory,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const catalogue = yield* Catalogue

    return yield* catalogue.createCategory(actor.userId, input)
  })
)

export const updateCategory = Handler.make(
  UpdateCategory,
  Effect.fnUntraced(function* ({ categoryId, ...fields }) {
    const actor = yield* Actor
    const catalogue = yield* Catalogue

    return yield* catalogue.updateCategory(actor.userId, categoryId, fields)
  })
)

export const createHabit = Handler.make(
  CreateHabit,
  Effect.fnUntraced(function* ({ categoryId, name, kind, ...options }) {
    const actor = yield* Actor
    const catalogue = yield* Catalogue
    const identity = yield* Identity

    const categories = yield* catalogue.listCategories(actor.userId)
    const hue = categories.find((category) => category.id === categoryId)?.hue ?? "sage"
    const today = yield* identity.today(actor.userId)

    return yield* catalogue.createHabit(
      actor.userId,
      withDefaults({ categoryId, name, kind, hue, trackedSince: today }, options)
    )
  })
)

export const updateHabit = Handler.make(
  UpdateHabit,
  Effect.fnUntraced(function* ({ habitId, ...changes }) {
    const actor = yield* Actor
    const catalogue = yield* Catalogue

    const habit = yield* catalogue.requireHabit(actor.userId, habitId)

    return yield* catalogue.updateHabit(actor.userId, habitId, { ...configOf(habit), ...changes })
  })
)

export const archiveHabit = Handler.make(
  ArchiveHabit,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const catalogue = yield* Catalogue

    yield* catalogue.archiveHabit(actor.userId, input.habitId)
  })
)

export const listHabits = Handler.make(
  ListHabits,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const catalogue = yield* Catalogue

    const categories = yield* catalogue.listCategories(actor.userId)
    const habits = yield* catalogue.listHabits(actor.userId, { includeArchived: input.includeArchived ?? false })

    return { categories, habits }
  })
)
