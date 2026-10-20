import { Context, DateTime, Duration, Effect, Exit, Layer, Option, Queue, Schema } from "effect"
import type { Crypto } from "effect"
import { OutboxId } from "../kernel/Ids.ts"
import { newId } from "../kernel/NewId.ts"
import { OutboxRepo } from "./OutboxRepo.ts"
import type { OutboxRow } from "./OutboxRepo.ts"

export type Topic<Name extends string, A, I> = {
  readonly name: Name
  readonly payload: Schema.Codec<A, I>
}

export const defineTopic = <const Name extends string, A, I>(
  name: Name,
  payload: Schema.Codec<A, I>
): Topic<Name, A, I> => ({
  name,
  payload
})

export class DeliveryFailed extends Schema.TaggedError<DeliveryFailed, { readonly brand: unique symbol }>()(
  "DeliveryFailed",
  { message: Schema.String }
) {}

export type Deliverer = {
  readonly topic: string
  readonly deliver: (json: string) => Effect.Effect<void, DeliveryFailed>
}

export const deliverer = <Name extends string, A, I>(
  topic: Topic<Name, A, I>,
  deliver: (payload: A) => Effect.Effect<void, DeliveryFailed>
): Deliverer => ({
  topic: topic.name,
  deliver: Effect.fn(`Outbox.deliver.${topic.name}`)(function* (json: string) {
    const payload = yield* Schema.decodeEffect(Schema.fromJsonString(topic.payload))(json).pipe(
      Effect.mapError((error) => new DeliveryFailed({ message: `undecodable payload: ${error.message}` }))
    )

    yield* deliver(payload)
  })
})

const maxAttempts = 8
const batchSize = 50
const backoff = (attempts: number): Duration.Duration => Duration.seconds(30 * 2 ** attempts)

const nextAttempt = (row: OutboxRow, now: DateTime.Utc): DateTime.Utc | null =>
  row.attempts + 1 >= maxAttempts ? null : DateTime.addDuration(now, backoff(row.attempts))

export class Outbox extends Context.Service<
  Outbox,
  {
    readonly enqueue: <Name extends string, A, I>(topic: Topic<Name, A, I>, payload: A) => Effect.Effect<void>
    readonly wake: Effect.Effect<void>
    readonly waitForWork: Effect.Effect<void>
    readonly deliverDue: Effect.Effect<number>
  }
>()("habits/framework/Outbox") {
  static readonly layer = (deliverers: ReadonlyArray<Deliverer>) =>
    Layer.effect(
      Outbox,
      Effect.gen(function* () {
        const repo = yield* OutboxRepo
        const context = yield* Effect.context<Crypto.Crypto>()
        const signal = yield* Queue.sliding<void>(1)
        const byTopic = new Map(deliverers.map((d) => [d.topic, d] as const))

        const enqueue = Effect.fn("Outbox.enqueue")(
          function* <Name extends string, A, I>(topic: Topic<Name, A, I>, payload: A) {
            const id = yield* newId(OutboxId)
            const json = yield* Schema.encodeEffect(Schema.fromJsonString(topic.payload))(payload).pipe(Effect.orDie)
            const now = yield* DateTime.now

            yield* repo.insert({ id, topic: topic.name, payload: json, now })
          },
          Effect.orDie,
          Effect.provideContext(context)
        )

        const wake = Queue.offer(signal, undefined).pipe(Effect.asVoid)

        const waitForWork = Effect.gen(function* () {
          const next = yield* repo.nextAttemptAt.pipe(Effect.orDie, Effect.withTracerEnabled(false))
          if (Option.isNone(next)) return yield* Queue.take(signal)
          const now = yield* DateTime.now
          const wait = Duration.max(Duration.zero, DateTime.distance(now, next.value))

          yield* Queue.take(signal).pipe(Effect.timeoutOption(wait))
        })

        const attempt = Effect.fn("Outbox.attempt")(function* (row: OutboxRow) {
          const target = byTopic.get(row.topic)
          if (target === undefined) return yield* new DeliveryFailed({ message: `no deliverer for ${row.topic}` })

          yield* target.deliver(row.payload)
        })

        const deliverOne = Effect.fn("Outbox.deliverOne")(function* (row: OutboxRow) {
          yield* Effect.annotateCurrentSpan({
            "outbox.topic": row.topic,
            "outbox.attempt": row.attempts + 1
          })

          const exit = yield* Effect.exit(attempt(row))
          const now = yield* DateTime.now
          if (Exit.isSuccess(exit)) return yield* repo.markDelivered(row.id, now)

          yield* repo.markFailed({
            id: row.id,
            error: String(exit.cause),
            nextAttemptAt: nextAttempt(row, now)
          })
        }, Effect.orDie)

        const deliverDue = Effect.gen(function* () {
          const now = yield* DateTime.now
          const rows = yield* repo.due(now, batchSize).pipe(Effect.withTracerEnabled(false))

          yield* Effect.forEach(rows, deliverOne, { discard: true })

          return rows.length
        }).pipe(Effect.orDie)

        return Outbox.of({ enqueue, wake, waitForWork, deliverDue })
      })
    )

  static readonly worker = Layer.effectDiscard(
    Effect.gen(function* () {
      const outbox = yield* Outbox

      yield* outbox.waitForWork.pipe(
        Effect.andThen(outbox.deliverDue),
        Effect.catchDefect((defect) => Effect.logError("Outbox round failed; retrying on the next wake", defect)),
        Effect.forever,
        Effect.forkScoped
      )
    })
  )
}
