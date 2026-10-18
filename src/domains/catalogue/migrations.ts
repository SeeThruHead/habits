import { Effect } from "effect";
import { SqlClient } from "effect/sql";

export const migrations = {
  "2026101820_catalogue_categories_habits": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    yield* sql`
      CREATE TABLE catalogue_categories (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        color TEXT NOT NULL,
        created_at TEXT NOT NULL,
        archived_at TEXT
      )
    `;
    yield* sql`
      CREATE TABLE catalogue_habits (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        category_id TEXT NOT NULL REFERENCES catalogue_categories (id),
        name TEXT NOT NULL,
        kind TEXT NOT NULL,
        color TEXT NOT NULL,
        created_at TEXT NOT NULL,
        archived_at TEXT
      )
    `;
    yield* sql`
      CREATE TABLE catalogue_audit (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        subject_id TEXT NOT NULL,
        change TEXT NOT NULL,
        recorded_at TEXT NOT NULL
      )
    `;
    yield* sql`CREATE INDEX catalogue_habits_user ON catalogue_habits (user_id)`;
  }),
};
