import { Effect } from "effect";
import { SqlClient } from "effect/sql";

export const migrations = {
  "2026101801_framework_outbox": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE framework_outbox (
        id TEXT PRIMARY KEY,
        topic TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL,
        next_attempt_at TEXT,
        attempts INTEGER NOT NULL,
        last_error TEXT,
        delivered_at TEXT
      )
    `;
    yield* sql`CREATE INDEX framework_outbox_due ON framework_outbox (next_attempt_at) WHERE delivered_at IS NULL`;
  }),
};
