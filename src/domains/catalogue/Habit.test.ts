import { assert, describe, it } from "@effect/vitest"
import { Arbitrary, Option, Schema } from "effect"
import { Day } from "../../kernel/Day.ts"
import { CategoryId, HabitId } from "../../kernel/Ids.ts"
import { CategoryNotFound } from "./Category.ts"
import {
  Habit,
  HabitConfig,
  HabitName,
  HabitNotFound,
  HabitOptions,
  applyPatch,
  changes,
  configOf,
  covering,
  dailyLimit,
  isEmptyPatch,
  withDefaults
} from "./Habit.ts"

describe("catalogue model", () => {
  it("a new habit is tapped once a day, any time, with weight one, unless told otherwise", () => {
    const config = withDefaults(
      {
        categoryId: CategoryId.make("01900000-0000-7000-8000-000000000001"),
        name: HabitName.make("Read"),
        kind: "do",
        hue: "clay",
        trackedSince: Day.make("2026-10-18")
      },
      {}
    )

    assert.deepInclude<object>(config, {
      measure: "check",
      target: 1,
      perWeek: 7,
      restDays: 0,
      slot: "anytime",
      weight: 1,
      streak: false,
      hue: "clay"
    })
  })

  it("an avoided habit keeps a streak unless told otherwise", () => {
    const base = {
      categoryId: CategoryId.make("01900000-0000-7000-8000-000000000001"),
      name: HabitName.make("Candy"),
      kind: "avoid" as const,
      hue: "clay" as const,
      trackedSince: Day.make("2026-10-18")
    }

    assert.isTrue(withDefaults(base, {}).streak)
    assert.isFalse(withDefaults(base, { streak: false }).streak)
  })

  it.prop(
    "logging a day moves the habit's start back only when the day is earlier",
    { habit: Arbitrary.schema(Habit), day: Arbitrary.schema(Day) },
    ({ habit, day }) => {
      const covered = covering(habit, day)

      assert.strictEqual(Option.isSome(covered), day < habit.trackedSince)
      assert.isTrue(Option.match(covered, { onNone: () => true, onSome: (moved) => moved.trackedSince === day }))
    }
  )

  it.prop(
    "options given to a new habit always win over the defaults",
    { config: Arbitrary.schema(HabitConfig), options: Arbitrary.schema(HabitOptions) },
    ({ config, options }) => {
      const merged = withDefaults(config, options)

      Object.entries(options).forEach(([key, value]) => assert.deepStrictEqual(Reflect.get(merged, key), value))
      assert.strictEqual(merged.name, config.name)
      assert.isTrue(Schema.is(HabitConfig)(merged))
    }
  )

  it.prop(
    "a habit's config is the habit without its id and archive flag",
    { habit: Arbitrary.schema(Habit) },
    ({ habit }) => {
      assert.deepStrictEqual({ id: habit.id, ...configOf(habit), archived: habit.archived }, habit)
    }
  )

  it.prop(
    "the changes between two configs, applied to the first, give the second, and name only what differs",
    { habit: Arbitrary.schema(Habit), after: Arbitrary.schema(HabitConfig) },
    ({ habit, after }) => {
      const patch = changes(configOf(habit), after)

      assert.deepStrictEqual(configOf(applyPatch(habit, patch)), after)
      assert.isTrue(Object.entries(patch).every(([key, value]) => Reflect.get(habit, key) !== value))
      assert.isTrue(isEmptyPatch(changes(after, after)))
      assert.strictEqual(applyPatch(habit, patch).id, habit.id)
    }
  )

  it.prop(
    "an avoided habit takes one slip a day, anything else up to its target",
    { habit: Arbitrary.schema(Habit) },
    ({ habit }) => {
      assert.strictEqual(dailyLimit(habit), habit.kind === "avoid" ? 1 : habit.target)
    }
  )

  it("errors explain themselves in plain words", () => {
    assert.strictEqual(
      new CategoryNotFound({ categoryId: CategoryId.make("01900000-0000-7000-8000-000000000001") }).message,
      "That category doesn't exist"
    )
    assert.strictEqual(
      new HabitNotFound({ habitId: HabitId.make("01900000-0000-7000-8000-000000000002") }).message,
      "That habit doesn't exist or was archived"
    )
  })
})
