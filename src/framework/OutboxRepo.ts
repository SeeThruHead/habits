import { Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import { SqlClient, SqlError, SqlSchema } from "effect/sql"
import { OutboxId } from "../kernel/Ids.ts"

export const OutboxRow = Schema.Struct({
  id: OutboxId,
  topic: Schema.String,
  payload: Schema.String,
  attempts: Schema.Int
})
export type OutboxRow = typeof OutboxRow.Type

export class OutboxRepoError extends Schema.TaggedError<OutboxRepoError, { readonly brand: unique symbol }>()(
  "OutboxRepoError",
  { cause: Schema.Defect() }
) {}

const repoError = Effect.mapError((cause: SqlError.SqlError | Schema.SchemaError) => new OutboxRepoError({ cause }))

export class OutboxRepo extends Context.Service<
  OutboxRepo,
  {
    insert(row: {
      readonly id: OutboxId
      readonly topic: string
      readonly payload: string
      readonly now: DateTime.Utc
    }): Effect.Effect<void, OutboxRepoError>
    due(now: DateTime.Utc, limit: number): Effect.Effect<ReadonlyArray<OutboxRow>, OutboxRepoError>
    readonly nextAttemptAt: Effect.Effect<Option.Option<DateTime.Utc>, OutboxRepoError>
    markDelivered(id: OutboxId, now: DateTime.Utc): Effect.Effect<void, OutboxRepoError>
    markFailed(failure: {
      readonly id: OutboxId
      readonly error: string
      readonly nextAttemptAt: DateTime.Utc | null
    }): Effect.Effect<void, OutboxRepoError>
  }
>()("habits/framework/OutboxRepo") {
  static readonly layer: Layer.Layer<OutboxRepo, never, SqlClient.SqlClient> = Layer.effect(
    OutboxRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const findDue = SqlSchema.findAll({
        Request: Schema.Struct({ now: Schema.String, limit: Schema.Int }),
        Result: OutboxRow,
        execute: ({ now, limit }) => sql`
          SELECT id, topic, payload, attempts
          FROM framework_outbox
          WHERE delivered_at IS NULL AND next_attempt_at IS NOT NULL AND next_attempt_at <= ${now}
          ORDER BY created_at
          LIMIT ${limit}
        `
      })

      const earliest = SqlSchema.findOneOption({
        Request: Schema.Void,
        Result: Schema.Struct({ next: Schema.DateTimeUtcFromString }),
        execute: () => sql`
          SELECT MIN(next_attempt_at) AS next
          FROM framework_outbox
          WHERE delivered_at IS NULL AND next_attempt_at IS NOT NULL
          HAVING next IS NOT NULL
        `
      })

      const nextAttemptAt = earliest(undefined).pipe(Effect.map(Option.map((row) => row.next)), repoError)

      const insert = Effect.fn("OutboxRepo.insert")(function* (row: {
        readonly id: OutboxId
        readonly topic: string
        readonly payload: string
        readonly now: DateTime.Utc
      }) {
        const now = DateTime.formatIso(row.now)

        yield* sql`
          INSERT INTO framework_outbox (id, topic, payload, created_at, next_attempt_at, attempts)
          VALUES (${row.id}, ${row.topic}, ${row.payload}, ${now}, ${now}, 0)
        `
      }, repoError)

      const due = Effect.fn("OutboxRepo.due")(function* (now: DateTime.Utc, limit: number) {
        return yield* findDue({ now: DateTime.formatIso(now), limit })
      }, repoError)

      const markDelivered = Effect.fn("OutboxRepo.markDelivered")(function* (id: OutboxId, now: DateTime.Utc) {
        yield* sql`
          UPDATE framework_outbox
          SET delivered_at = ${DateTime.formatIso(now)}, attempts = attempts + 1, last_error = NULL
          WHERE id = ${id}
        `
      }, repoError)

      const markFailed = Effect.fn("OutboxRepo.markFailed")(function* (failure: {
        readonly id: OutboxId
        readonly error: string
        readonly nextAttemptAt: DateTime.Utc | null
      }) {
        const next = failure.nextAttemptAt === null ? null : DateTime.formatIso(failure.nextAttemptAt)

        yield* sql`
          UPDATE framework_outbox
          SET attempts = attempts + 1, last_error = ${failure.error}, next_attempt_at = ${next}
          WHERE id = ${failure.id}
        `
      }, repoError)

      return OutboxRepo.of({ insert, due, nextAttemptAt, markDelivered, markFailed })
    })
  )
}
