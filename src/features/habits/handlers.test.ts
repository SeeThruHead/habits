import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { asActor, atNow, signedIn, TestServices } from "../../../test/support.ts"
import { CategoryName } from "../../domains/catalogue/Category.ts"
import { HabitName, PerWeek, Target, Unit } from "../../domains/catalogue/Habit.ts"
import { CategoryId } from "../../kernel/Ids.ts"
import { archiveHabit, createCategory, createHabit, listHabits, updateCategory, updateHabit } from "./handlers.ts"

describe("habit handlers", () => {
  it.effect("create a habit with sensible defaults and the category's colour", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const reading = yield* createCategory.run({ name: CategoryName.make("Reading"), hue: "clay" }).pipe(run)

      const habit = yield* createHabit
        .run({ categoryId: reading.id, name: HabitName.make("Read 20 minutes"), kind: "do" })
        .pipe(run)

      assert.deepInclude<object>(habit, {
        hue: "clay",
        measure: "check",
        target: 1,
        unit: "",
        perWeek: 7,
        restDays: 0,
        slot: "anytime",
        weight: 1,
        streak: false
      })
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("take the options they are given", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const health = yield* createCategory.run({ name: CategoryName.make("Health"), hue: "sky" }).pipe(run)

      const water = yield* createHabit
        .run({
          categoryId: health.id,
          name: HabitName.make("Water"),
          kind: "do",
          measure: "count",
          target: Target.make(8),
          unit: Unit.make("cups"),
          slot: "afternoon",
          hue: "rose"
        })
        .pipe(run)

      assert.deepInclude<object>(water, { measure: "count", target: 8, unit: "cups", slot: "afternoon", hue: "rose" })
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("refuse a habit in a category that doesn't exist", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn

      const error = yield* createHabit
        .run({
          categoryId: CategoryId.make("01900000-0000-7000-8000-000000000001"),
          name: HabitName.make("X"),
          kind: "do"
        })
        .pipe(asActor(actor), Effect.flip)

      assert.strictEqual(error._tag, "CategoryNotFound")
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("update only the fields given, rename categories and archive", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const fitness = yield* createCategory.run({ name: CategoryName.make("Fitness"), hue: "sage" }).pipe(run)
      const gym = yield* createHabit.run({ categoryId: fitness.id, name: HabitName.make("Gym"), kind: "do" }).pipe(run)

      const updated = yield* updateHabit.run({ habitId: gym.id, perWeek: PerWeek.make(3), slot: "evening" }).pipe(run)
      const renamed = yield* updateCategory
        .run({ categoryId: fitness.id, name: CategoryName.make("Movement"), hue: "sky" })
        .pipe(run)
      const before = yield* listHabits.run({}).pipe(run)
      yield* archiveHabit.run({ habitId: gym.id }).pipe(run)
      const after = yield* listHabits.run({}).pipe(run)
      const everything = yield* listHabits.run({ includeArchived: true }).pipe(run)

      assert.deepInclude<object>(updated, { name: "Gym", perWeek: 3, slot: "evening", kind: "do" })
      assert.strictEqual(renamed.name, "Movement")
      assert.deepStrictEqual(
        before.categories.map((category) => category.name),
        ["Movement"]
      )
      assert.lengthOf(before.habits, 1)
      assert.lengthOf(after.habits, 0)
      assert.isTrue(everything.habits[0]?.archived)
    }).pipe(Effect.provide(TestServices))
  )
})
