import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const migrations = {
  "2026102010_notifications_devices": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient

    yield* sql`
      CREATE TABLE notifications_devices (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        endpoint TEXT NOT NULL UNIQUE,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `
    yield* sql`CREATE INDEX notifications_devices_user ON notifications_devices (user_id)`
    yield* sql`
      CREATE TABLE notifications_vapid (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        public_key TEXT NOT NULL,
        signing_key TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `
  })
}
