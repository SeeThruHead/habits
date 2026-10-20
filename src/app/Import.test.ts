import { assert, describe, it } from "@effect/vitest"
import { Effect, Exit, Layer } from "effect"
import { SqlClient } from "effect/sql"
import { atNow, breakTable, loggedEvents, signedIn, TestServices } from "../../test/support.ts"
import { Catalogue } from "../domains/catalogue/Catalogue.ts"
import { Dashboards } from "../domains/dashboards/Dashboards.ts"
import { Tracking } from "../domains/tracking/Tracking.ts"
import { Day } from "../kernel/Day.ts"
import * as Import from "./Import.ts"

const TestLayer = Import.Legacy.pipe(Layer.provideMerge(TestServices))

const category = "01900000-0000-7000-8000-0000000000c1"
const kept = "01900000-0000-7000-8000-0000000000a1"
const archived = "01900000-0000-7000-8000-0000000000a2"
const day = Day.make("2026-10-17")

const legacyRows = Effect.fnUntraced(function* (userId: string) {
  const sql = yield* SqlClient.SqlClient
  const habit = (id: string, name: string, archivedAt: string | null) => sql`
    INSERT INTO catalogue_habits
      (id, user_id, category_id, name, kind, measure, target, unit, per_week, rest_days, slot, weight, streak, make_up, hue, tracked_since, created_at, archived_at)
    VALUES
      (${id}, ${userId}, ${category}, ${name}, 'do', 'check', 1, '', 7, 0, 'anytime', 1, 0, 1, 'sage', '2026-10-01', '2026-10-01T08:00:00.000Z', ${archivedAt})
  `
  const entry = (id: string, kind: string, retracts: string | null) => sql`
    INSERT INTO tracking_entries (id, user_id, habit_id, kind, for_day, occurred_at, recorded_at, device_id, retracts, schema_version)
    VALUES (${id}, ${userId}, ${kept}, ${kind}, ${day}, '2026-10-17T09:00:00.000Z', '2026-10-17T09:00:01.000Z',
            '01900000-0000-7000-8000-0000000000d1', ${retracts}, 1)
  `

  yield* sql`
    INSERT INTO catalogue_categories (id, user_id, name, hue, created_at)
    VALUES (${category}, ${userId}, 'Health', 'sage', '2026-10-01T07:00:00.000Z')
  `
  yield* habit(kept, "Stretch", null)
  yield* habit(archived, "Old", "2026-10-05T00:00:00.000Z")
  yield* entry("01900000-0000-7000-8000-00000000e001", "done", null)
  yield* entry("01900000-0000-7000-8000-00000000e002", "retracted", "01900000-0000-7000-8000-00000000e001")
  yield* entry("01900000-0000-7000-8000-00000000e003", "done", null)
  yield* sql`
    INSERT INTO dashboards_boards (id, user_id, name, position, tiles, created_at, updated_at)
    VALUES ('01900000-0000-7000-8000-0000000000b1', ${userId}, 'Overview', 0, '[]', '2026-10-01T07:00:00.000Z', '2026-10-01T07:00:00.000Z')
  `
})

describe("Import", () => {
  it.effect("turns a user's rows into events once, so the store shows the same habits, taps and dashboards", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      yield* legacyRows(actor.userId)

      const first = yield* Import.run
      const second = yield* Import.run
      const catalogue = yield* Catalogue
      const tracking = yield* Tracking
      const dashboards = yield* Dashboards

      assert.deepStrictEqual(first, [8])
      assert.deepStrictEqual(second, [0])
      assert.strictEqual(yield* loggedEvents(actor.userId, 8), 8)
      assert.deepStrictEqual(
        (yield* catalogue.listCategories(actor.userId)).map((found) => found.name),
        ["Health"]
      )
      assert.deepStrictEqual(
        (yield* catalogue.listHabits(actor.userId, { includeArchived: true })).map((found) => [
          found.name,
          found.archived
        ]),
        [
          ["Stretch", false],
          ["Old", true]
        ]
      )
      assert.deepStrictEqual(
        (yield* tracking.dayCounts(actor.userId, { from: day, to: day })).map((count) => count.count),
        [1]
      )
      assert.deepStrictEqual(
        (yield* dashboards.list(actor.userId)).map((board) => board.name),
        ["Overview"]
      )
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("a user with nothing to carry over gets no events", () =>
    Effect.gen(function* () {
      const actor = yield* signedIn

      assert.deepStrictEqual(yield* Import.run, [0])
      assert.strictEqual(yield* loggedEvents(actor.userId, 0), 0)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("an unreadable old table stops the start rather than importing half a user", () =>
    Effect.forEach(["catalogue_habits", "dashboards_boards", "tracking_entries"], (table) =>
      Effect.gen(function* () {
        yield* signedIn
        yield* breakTable(table)

        return Exit.hasDies(yield* Import.run.pipe(Effect.exit))
      }).pipe(Effect.provide(TestLayer))
    ).pipe(Effect.map((died) => assert.deepStrictEqual(died, [true, true, true])))
  )
})
