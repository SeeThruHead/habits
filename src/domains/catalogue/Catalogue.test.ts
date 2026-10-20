import { assert, describe, it } from "@effect/vitest"
import { Day } from "../../kernel/Day.ts"
import { Effect, Exit, Layer } from "effect"
import {
  atNow,
  givenCategory,
  givenHabit,
  Infrastructure,
  breakStoreTable,
  loggedEvents
} from "../../../test/support.ts"
import { CategoryId, HabitId, UserId } from "../../kernel/Ids.ts"
import { Catalogue } from "./Catalogue.ts"
import { CatalogueRepo } from "./CatalogueRepo.ts"
import { CategoryName } from "./Category.ts"
import { HabitName, PerWeek, configOf, withDefaults } from "./Habit.ts"

const TestLayer = Catalogue.layer.pipe(Layer.provideMerge(Infrastructure))

const userId = UserId.make("01900000-0000-7000-8000-0000000000aa")
const other = UserId.make("01900000-0000-7000-8000-0000000000bb")

const missingCategory = CategoryId.make("01900000-0000-7000-8000-000000000001")
const missingHabit = HabitId.make("01900000-0000-7000-8000-000000000002")

describe("Catalogue", () => {
  it.effect("creates, renames and lists categories, and audits each change", () =>
    Effect.gen(function* () {
      yield* atNow
      const catalogue = yield* Catalogue
      const fitness = yield* givenCategory(userId, "Fitness", "sage")
      yield* givenCategory(userId, "Reading", "clay")

      const renamed = yield* catalogue.updateCategory(userId, fitness.id, {
        name: CategoryName.make("Movement"),
        hue: "sky"
      })
      const listed = yield* catalogue.listCategories(userId)

      assert.deepStrictEqual(
        listed.map((category) => [category.name, category.hue]),
        [
          ["Movement", "sky"],
          ["Reading", "clay"]
        ]
      )
      assert.strictEqual(renamed.id, fitness.id)
      assert.strictEqual(yield* loggedEvents(userId, 3), 3)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("refuses to update a category that doesn't exist", () =>
    Effect.gen(function* () {
      yield* atNow
      const catalogue = yield* Catalogue

      const error = yield* catalogue
        .updateCategory(userId, missingCategory, { name: CategoryName.make("X"), hue: "sage" })
        .pipe(Effect.flip)

      assert.strictEqual(error._tag, "CategoryNotFound")
      assert.isString(error.message)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("creates a habit with its full configuration and reads it back", () =>
    Effect.gen(function* () {
      yield* atNow
      const catalogue = yield* Catalogue
      const health = yield* givenCategory(userId, "Health", "sky")

      const water = yield* givenHabit(userId, health, "Water", { measure: "count", streak: true })
      const found = yield* catalogue.requireHabit(userId, water.id)

      assert.deepStrictEqual(found, water)
      assert.strictEqual(found.measure, "count")
      assert.isTrue(found.streak)
      assert.isFalse(found.archived)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("refuses a habit in a category that doesn't exist", () =>
    Effect.gen(function* () {
      yield* atNow
      const catalogue = yield* Catalogue

      const error = yield* catalogue
        .createHabit(
          userId,
          withDefaults(
            {
              categoryId: missingCategory,
              name: HabitName.make("Gym"),
              kind: "do",
              hue: "sage",
              trackedSince: Day.make("2026-10-18")
            },
            {}
          )
        )
        .pipe(Effect.flip)

      assert.strictEqual(error._tag, "CategoryNotFound")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("updates a habit, including moving it to another category", () =>
    Effect.gen(function* () {
      yield* atNow
      const catalogue = yield* Catalogue
      const fitness = yield* givenCategory(userId, "Fitness")
      const health = yield* givenCategory(userId, "Health", "sky")
      const gym = yield* givenHabit(userId, fitness, "Gym")

      const updated = yield* catalogue.updateHabit(userId, gym.id, {
        ...configOf(gym),
        categoryId: health.id,
        perWeek: PerWeek.make(3),
        streak: true
      })

      assert.strictEqual(updated.categoryId, health.id)
      assert.isTrue((yield* catalogue.requireHabit(userId, gym.id)).streak)
      assert.deepStrictEqual(yield* catalogue.requireHabit(userId, gym.id), updated)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("a habit can be made to refuse make-ups, and allow them again", () =>
    Effect.gen(function* () {
      yield* atNow
      const catalogue = yield* Catalogue
      const health = yield* givenCategory(userId, "Health")
      const peloton = yield* givenHabit(userId, health, "Peloton", { perWeek: PerWeek.make(1), makeUp: false })

      assert.isFalse((yield* catalogue.requireHabit(userId, peloton.id)).makeUp)
      yield* catalogue.updateHabit(userId, peloton.id, { ...configOf(peloton), makeUp: true })
      assert.isTrue((yield* catalogue.requireHabit(userId, peloton.id)).makeUp)
      yield* catalogue.updateHabit(userId, peloton.id, { ...configOf(peloton), makeUp: false })
      assert.isFalse((yield* catalogue.requireHabit(userId, peloton.id)).makeUp)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("refuses to update a missing habit or move one to a missing category", () =>
    Effect.gen(function* () {
      yield* atNow
      const catalogue = yield* Catalogue
      const fitness = yield* givenCategory(userId)
      const gym = yield* givenHabit(userId, fitness)

      const missing = yield* catalogue.updateHabit(userId, missingHabit, configOf(gym)).pipe(Effect.flip)
      const moved = yield* catalogue
        .updateHabit(userId, gym.id, { ...configOf(gym), categoryId: missingCategory })
        .pipe(Effect.flip)

      assert.strictEqual(missing._tag, "HabitNotFound")
      assert.strictEqual(moved._tag, "CategoryNotFound")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("archived habits disappear unless asked for, and can't be archived twice", () =>
    Effect.gen(function* () {
      yield* atNow
      const catalogue = yield* Catalogue
      const fitness = yield* givenCategory(userId)
      const gym = yield* givenHabit(userId, fitness, "Gym")
      yield* givenHabit(userId, fitness, "Stretch")

      yield* catalogue.archiveHabit(userId, gym.id)

      const active = yield* catalogue.listHabits(userId, { includeArchived: false })
      const all = yield* catalogue.listHabits(userId, { includeArchived: true })
      assert.deepStrictEqual(
        active.map((habit) => habit.name),
        ["Stretch"]
      )
      assert.deepStrictEqual(
        all.map((habit) => [habit.name, habit.archived]),
        [
          ["Gym", true],
          ["Stretch", false]
        ]
      )
      assert.strictEqual((yield* catalogue.requireHabit(userId, gym.id).pipe(Effect.flip))._tag, "HabitNotFound")
      assert.strictEqual((yield* catalogue.archiveHabit(userId, gym.id).pipe(Effect.flip))._tag, "HabitNotFound")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("keeps each user's habits apart", () =>
    Effect.gen(function* () {
      yield* atNow
      const catalogue = yield* Catalogue
      const fitness = yield* givenCategory(userId)
      const gym = yield* givenHabit(userId, fitness)

      assert.lengthOf(yield* catalogue.listHabits(other, { includeArchived: true }), 0)
      assert.strictEqual((yield* catalogue.requireHabit(other, gym.id).pipe(Effect.flip))._tag, "HabitNotFound")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("repository failures surface as defects", () =>
    Effect.gen(function* () {
      yield* atNow
      const catalogue = yield* Catalogue
      yield* breakStoreTable(userId, "catalogue_categories")

      assert.isTrue(Exit.hasDies(yield* catalogue.listCategories(userId).pipe(Effect.exit)))
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("saving a habit the store doesn't have changes nothing", () =>
    Effect.gen(function* () {
      yield* atNow
      const repo = yield* CatalogueRepo
      const ghost = {
        id: missingHabit,
        archived: false,
        ...withDefaults(
          {
            categoryId: missingCategory,
            name: HabitName.make("Ghost"),
            kind: "do",
            hue: "sage",
            trackedSince: Day.make("2026-10-18")
          },
          {}
        )
      }

      yield* repo.updateHabit(userId, ghost)

      assert.lengthOf(yield* repo.listHabits(userId, true), 0)
    }).pipe(Effect.provide(CatalogueRepo.layer.pipe(Layer.provideMerge(Infrastructure))))
  )
})
