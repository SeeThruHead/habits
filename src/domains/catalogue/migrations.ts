import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const migrations = {
  "2026101820_catalogue_categories_habits": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient

    yield* sql`
      CREATE TABLE catalogue_categories (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        hue TEXT NOT NULL,
        created_at TEXT NOT NULL,
        archived_at TEXT
      )
    `
    yield* sql`
      CREATE TABLE catalogue_habits (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        category_id TEXT NOT NULL REFERENCES catalogue_categories (id),
        name TEXT NOT NULL,
        kind TEXT NOT NULL,
        measure TEXT NOT NULL,
        target INTEGER NOT NULL,
        unit TEXT NOT NULL,
        per_week INTEGER NOT NULL,
        rest_days INTEGER NOT NULL,
        slot TEXT NOT NULL,
        weight INTEGER NOT NULL,
        streak INTEGER NOT NULL,
        hue TEXT NOT NULL,
        created_at TEXT NOT NULL,
        archived_at TEXT
      )
    `
    yield* sql`
      CREATE TABLE catalogue_audit (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        subject_id TEXT NOT NULL,
        change TEXT NOT NULL,
        recorded_at TEXT NOT NULL
      )
    `
    yield* sql`CREATE INDEX catalogue_habits_user ON catalogue_habits (user_id)`
    yield* sql`CREATE INDEX catalogue_categories_user ON catalogue_categories (user_id)`
  }),
  "2026101910_catalogue_tracked_since": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient

    yield* sql`ALTER TABLE catalogue_habits ADD COLUMN tracked_since TEXT`
    yield* sql`UPDATE catalogue_habits SET tracked_since = substr(created_at, 1, 10) WHERE tracked_since IS NULL`
  }),
  "2026101923_catalogue_make_up": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient

    yield* sql`ALTER TABLE catalogue_habits ADD COLUMN make_up INTEGER NOT NULL DEFAULT 1`
  })
}
