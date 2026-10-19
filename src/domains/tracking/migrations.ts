import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const migrations = {
  "2026101830_tracking_entries": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient

    yield* sql`
      CREATE TABLE tracking_entries (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        habit_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        for_day TEXT NOT NULL,
        occurred_at TEXT NOT NULL,
        recorded_at TEXT NOT NULL,
        device_id TEXT NOT NULL,
        retracts TEXT,
        schema_version INTEGER NOT NULL
      )
    `
    yield* sql`CREATE INDEX tracking_entries_user_habit ON tracking_entries (user_id, habit_id, for_day)`
    yield* sql`CREATE INDEX tracking_entries_user_day ON tracking_entries (user_id, for_day)`
    yield* sql`CREATE INDEX tracking_entries_retracts ON tracking_entries (user_id, retracts)`
  })
}
