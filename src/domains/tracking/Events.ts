import { Events, State } from "@livestore/livestore"
import { DateTime, Schema } from "effect"
import { Entry } from "./Entry.ts"
import { canLog } from "./Log.ts"

const { text } = State.SQLite

export const tables = {
  entries: State.SQLite.table({
    name: "tracking_entries",
    columns: {
      id: text({ primaryKey: true }),
      habit_id: text(),
      kind: text(),
      for_day: text(),
      occurred_at: text(),
      recorded_at: text(),
      device_id: text(),
      retracts: text({ nullable: true })
    },
    indexes: [
      { name: "tracking_entries_habit_day", columns: ["habit_id", "for_day"] },
      { name: "tracking_entries_retracts", columns: ["retracts"] }
    ]
  })
}

export const events = {
  entryRecorded: Events.synced({
    name: "v1.EntryRecorded",
    schema: Schema.Struct({ entry: Entry, recordedAt: Schema.String, limit: Schema.NullOr(Schema.Int) })
  })
}

export const activeCountSql = `
  SELECT COUNT(*) AS count FROM tracking_entries e
  WHERE e.habit_id = $habitId AND e.for_day = $forDay AND e.kind = 'done'
    AND NOT EXISTS (SELECT 1 FROM tracking_entries r WHERE r.retracts = e.id)
`

const Count = Schema.Array(Schema.Struct({ count: Schema.Int }))

const Target = Schema.Array(Schema.Struct({ kind: Schema.String, undone: Schema.Int }))

type Query = (args: { readonly query: string; readonly bindValues: { readonly [key: string]: string } }) => unknown

const exists = (query: Query, id: string): boolean =>
  Schema.decodeUnknownSync(Schema.Array(Schema.Unknown))(
    query({ query: "SELECT 1 FROM tracking_entries WHERE id = $id", bindValues: { id } })
  ).length > 0

const activeCount = (query: Query, entry: Entry): number =>
  Schema.decodeUnknownSync(Count)(
    query({ query: activeCountSql, bindValues: { habitId: entry.habitId, forDay: entry.forDay } })
  )[0]?.count ?? 0

const isUndoable = (query: Query, retracts: string): boolean => {
  const target = Schema.decodeUnknownSync(Target)(
    query({
      query:
        "SELECT kind, (SELECT COUNT(*) FROM tracking_entries r WHERE r.retracts = e.id) AS undone FROM tracking_entries e WHERE id = $id",
      bindValues: { id: retracts }
    })
  )[0]
  if (target === undefined) return false

  return target.kind === "done" && target.undone === 0
}

const isAllowed = (query: Query, entry: Entry, limit: number | null): boolean => {
  if (exists(query, entry.id)) return false
  if (entry.retracts !== null) return isUndoable(query, entry.retracts)

  return limit === null || canLog(activeCount(query, entry), limit)
}

const row = (entry: Entry, recordedAt: string) => ({
  id: entry.id,
  habit_id: entry.habitId,
  kind: entry.kind,
  for_day: entry.forDay,
  occurred_at: DateTime.formatIso(entry.occurredAt),
  recorded_at: recordedAt,
  device_id: entry.deviceId,
  retracts: entry.retracts
})

export const materializers = State.SQLite.materializers(events, {
  "v1.EntryRecorded": ({ entry, recordedAt, limit }, { query }) =>
    isAllowed(query, entry, limit) ? tables.entries.insert(row(entry, recordedAt)) : []
})
