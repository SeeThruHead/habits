import { assert, describe, it } from "@effect/vitest"
import { Arbitrary, Schema } from "effect"
import { CategoryId, HabitId } from "../../kernel/Ids.ts"
import { CategoryNotFound } from "./Category.ts"
import {
  Habit,
  HabitConfig,
  HabitName,
  HabitNotFound,
  HabitOptions,
  configOf,
  dailyLimit,
  withDefaults
} from "./Habit.ts"

describe("catalogue model", () => {
  it("a new habit is tapped once a day, any time, with weight one, unless told otherwise", () => {
    const config = withDefaults(
      {
        categoryId: CategoryId.make("01900000-0000-7000-8000-000000000001"),
        name: HabitName.make("Read"),
        kind: "do",
        hue: "clay"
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
