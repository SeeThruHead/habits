import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const migrations = {
  "2026101810_identity_users": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient

    yield* sql`
      CREATE TABLE identity_users (
        id TEXT PRIMARY KEY,
        subject TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        time_zone TEXT NOT NULL,
        day_cutoff_hour INTEGER NOT NULL,
        settings TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      )
    `
    yield* sql`
      CREATE TABLE identity_passwords (
        user_id TEXT PRIMARY KEY REFERENCES identity_users (id),
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `
    yield* sql`
      CREATE TABLE identity_api_tokens (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES identity_users (id),
        name TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL,
        revoked_at TEXT
      )
    `
    yield* sql`
      CREATE TABLE identity_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES identity_users (id),
        token_hash TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        ended_at TEXT
      )
    `
  })
}
