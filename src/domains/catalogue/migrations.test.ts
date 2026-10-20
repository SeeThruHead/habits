import { assert, describe, it } from "@effect/vitest"
import { SqliteClient } from "@effect/sql-sqlite-bun"
import { Effect } from "effect"
import { SqlClient } from "effect/sql"
import { migrations } from "./migrations.ts"

describe("catalogue migrations", () => {
  it.effect("habits created before tracking started was recorded are tracked from the day they were created", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient
      yield* migrations["2026101820_catalogue_categories_habits"]
      yield* sql`
        INSERT INTO catalogue_habits
          (id, user_id, category_id, name, kind, measure, target, unit, per_week, rest_days, slot, weight, streak, hue, created_at)
        VALUES ('h', 'u', 'c', 'Alcohol', 'avoid', 'check', 1, '', 7, 0, 'anytime', 2, 0, 'clay', '2026-10-17T22:00:00.000Z')
      `

      yield* migrations["2026101910_catalogue_tracked_since"]
      const rows = yield* sql<{ readonly tracked_since: string }>`SELECT tracked_since FROM catalogue_habits`

      assert.deepStrictEqual(rows, [{ tracked_since: "2026-10-17" }])
    }).pipe(Effect.provide(SqliteClient.layer({ filename: ":memory:" })))
  )

  it.effect("habits made before make-ups existed allow them", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient
      yield* migrations["2026101820_catalogue_categories_habits"]
      yield* migrations["2026101910_catalogue_tracked_since"]
      yield* sql`
        INSERT INTO catalogue_habits
          (id, user_id, category_id, name, kind, measure, target, unit, per_week, rest_days, slot, weight, streak, hue, tracked_since, created_at)
        VALUES ('h', 'u', 'c', 'Peloton', 'do', 'check', 1, '', 1, 0, 'anytime', 1, 0, 'sage', '2026-10-19', '2026-10-19T12:00:00.000Z')
      `

      yield* migrations["2026101923_catalogue_make_up"]
      const rows = yield* sql<{ readonly make_up: number }>`SELECT make_up FROM catalogue_habits`

      assert.deepStrictEqual(rows, [{ make_up: 1 }])
    }).pipe(Effect.provide(SqliteClient.layer({ filename: ":memory:" })))
  )
})
