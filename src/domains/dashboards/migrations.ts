import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const migrations = {
  "2026101840_dashboards_boards": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient

    yield* sql`
      CREATE TABLE dashboards_boards (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        position INTEGER NOT NULL,
        tiles TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `
    yield* sql`CREATE INDEX dashboards_boards_user ON dashboards_boards (user_id, position)`
  })
}
