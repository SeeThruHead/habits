import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { freshStore, rows } from "../../../test/live.ts"
import { Day } from "../../kernel/Day.ts"
import { CategoryId, HabitId } from "../../kernel/Ids.ts"
import { CategoryName } from "./Category.ts"
import { events } from "./Events.ts"
import { HabitName, PerWeek, RestDays, Target, Unit, Weight, withDefaults } from "./Habit.ts"

const categoryId = CategoryId.make("01900000-0000-7000-8000-0000000000c1")
const habitId = HabitId.make("01900000-0000-7000-8000-0000000000a1")
const createdAt = "2026-10-18T16:00:00.000Z"

const habit = {
  id: habitId,
  archived: false,
  ...withDefaults(
    { categoryId, name: HabitName.make("Stretch"), kind: "do", hue: "sage", trackedSince: Day.make("2026-10-01") },
    {}
  )
}

const everything = {
  categoryId,
  name: HabitName.make("Yoga"),
  kind: "avoid" as const,
  measure: "count" as const,
  target: Target.make(3),
  unit: Unit.make("min"),
  perWeek: PerWeek.make(4),
  restDays: RestDays.make(1),
  slot: "morning" as const,
  weight: Weight.make(2),
  streak: true,
  makeUp: false,
  hue: "sky" as const,
  trackedSince: Day.make("2026-09-01")
}

describe("catalogue events", () => {
  it.effect("categories are created and renamed", () =>
    Effect.gen(function* () {
      const store = yield* freshStore
      const category = { id: categoryId, name: CategoryName.make("Health"), hue: "sage" as const }

      store.commit(
        events.categoryCreated({ category, createdAt }),
        events.categoryUpdated({ category: { ...category, name: CategoryName.make("Body"), hue: "sky" } })
      )

      assert.deepStrictEqual(rows(store, "SELECT name, hue FROM catalogue_categories"), [{ name: "Body", hue: "sky" }])
    }).pipe(Effect.scoped)
  )

  it.effect("a patch changes only the fields it names, an empty one changes nothing, and archiving happens once", () =>
    Effect.gen(function* () {
      const store = yield* freshStore

      store.commit(events.habitCreated({ habit, createdAt }), events.habitUpdated({ habitId, patch: {} }))
      const untouched = rows(store, "SELECT name, weight FROM catalogue_habits")
      store.commit(
        events.habitUpdated({ habitId, patch: everything }),
        events.habitArchived({ habitId, archivedAt: "2026-10-19T00:00:00.000Z" }),
        events.habitArchived({ habitId, archivedAt: "2026-10-20T00:00:00.000Z" })
      )

      assert.deepStrictEqual(untouched, [{ name: "Stretch", weight: 1 }])
      assert.deepStrictEqual(rows(store, "SELECT * FROM catalogue_habits"), [
        {
          id: habitId,
          category_id: categoryId,
          name: "Yoga",
          kind: "avoid",
          measure: "count",
          target: 3,
          unit: "min",
          per_week: 4,
          rest_days: 1,
          slot: "morning",
          weight: 2,
          streak: 1,
          make_up: 0,
          hue: "sky",
          tracked_since: "2026-09-01",
          created_at: createdAt,
          archived_at: "2026-10-19T00:00:00.000Z"
        }
      ])
    }).pipe(Effect.scoped)
  )
})
