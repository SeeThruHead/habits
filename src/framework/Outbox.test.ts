import { assert, describe, it } from "@effect/vitest"
import { Context, Effect, Fiber, Layer, Ref, Schema } from "effect"
import { TestClock } from "effect/testing"
import { SqlClient } from "effect/sql"
import { atNow, breakTable, Infrastructure } from "../../test/support.ts"
import { migrations } from "./migrations.ts"
import { DeliveryFailed, defineTopic, deliverer, Outbox } from "./Outbox.ts"
import { OutboxRepo } from "./OutboxRepo.ts"

const Greeting = defineTopic("test.greeting", Schema.Struct({ to: Schema.String }))
const Orphan = defineTopic("test.orphan", Schema.Struct({ to: Schema.String }))

class Inbox extends Context.Service<
  Inbox,
  { readonly delivered: Ref.Ref<ReadonlyArray<string>>; readonly failuresLeft: Ref.Ref<number> }
>()("test/Inbox") {
  static readonly layer = (failures: number) =>
    Layer.effect(
      Inbox,
      Effect.all({ delivered: Ref.make<ReadonlyArray<string>>([]), failuresLeft: Ref.make(failures) })
    )
}

const RecordingOutbox = Layer.unwrap(
  Effect.gen(function* () {
    const inbox = yield* Inbox

    return Outbox.layer([
      deliverer(
        Greeting,
        Effect.fnUntraced(function* (payload) {
          const left = yield* Ref.getAndUpdate(inbox.failuresLeft, (n) => n - 1)
          if (left > 0) return yield* new DeliveryFailed({ message: "push service unavailable" })

          yield* Ref.update(inbox.delivered, (all) => [...all, payload.to])
        })
      )
    ])
  })
).pipe(Layer.provide(OutboxRepo.layer))

const withFailures = (failures: number) =>
  RecordingOutbox.pipe(Layer.provideMerge(Inbox.layer(failures)), Layer.provideMerge(Infrastructure))

const lastError = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  const rows = yield* sql<{
    readonly last_error: string | null
    readonly attempts: number
  }>`SELECT last_error, attempts FROM framework_outbox`

  return rows[0]
})

const delivered = Effect.flatMap(Inbox, (inbox) => Ref.get(inbox.delivered))

describe("Outbox", () => {
  it.effect("retries a failed delivery after a backoff and then delivers it", () =>
    Effect.gen(function* () {
      yield* atNow
      const outbox = yield* Outbox
      yield* outbox.enqueue(Greeting, { to: "Shane" })

      assert.strictEqual(yield* outbox.deliverDue, 1)
      assert.include((yield* lastError)?.last_error ?? "", "push service unavailable")
      assert.strictEqual(yield* outbox.deliverDue, 0)

      yield* TestClock.adjust("31 seconds")
      assert.strictEqual(yield* outbox.deliverDue, 1)
      assert.deepStrictEqual(yield* delivered, ["Shane"])
      assert.strictEqual(yield* outbox.deliverDue, 0)
    }).pipe(Effect.provide(withFailures(1)))
  )

  it.effect("gives up after eight attempts", () =>
    Effect.gen(function* () {
      yield* atNow
      const outbox = yield* Outbox
      yield* outbox.enqueue(Greeting, { to: "Shane" })

      const rounds = yield* Effect.forEach(Array.from({ length: 10 }), () =>
        Effect.tap(outbox.deliverDue, () => TestClock.adjust("12 hours"))
      )

      assert.deepStrictEqual(rounds, [1, 1, 1, 1, 1, 1, 1, 1, 0, 0])
      assert.strictEqual((yield* lastError)?.attempts, 8)
      assert.deepStrictEqual(yield* delivered, [])
    }).pipe(Effect.provide(withFailures(100)))
  )

  it.effect("records a topic nobody delivers as a failure instead of crashing", () =>
    Effect.gen(function* () {
      yield* atNow
      const outbox = yield* Outbox
      yield* outbox.enqueue(Orphan, { to: "Shane" })

      assert.strictEqual(yield* outbox.deliverDue, 1)
      assert.include((yield* lastError)?.last_error ?? "", "no deliverer for test.orphan")
    }).pipe(Effect.provide(withFailures(0)))
  )

  it.effect("records a payload that no longer decodes as a failure", () =>
    Effect.gen(function* () {
      yield* atNow
      const outbox = yield* Outbox
      const sql = yield* SqlClient.SqlClient
      yield* outbox.enqueue(Greeting, { to: "Shane" })
      yield* sql`UPDATE framework_outbox SET payload = '{"from":"nobody"}'`

      assert.strictEqual(yield* outbox.deliverDue, 1)
      assert.include((yield* lastError)?.last_error ?? "", "undecodable payload")
    }).pipe(Effect.provide(withFailures(0)))
  )

  it.effect("the worker keeps delivering after a round fails", () =>
    Effect.gen(function* () {
      yield* atNow
      const outbox = yield* Outbox
      yield* Layer.build(Outbox.worker)

      yield* breakTable("framework_outbox")
      yield* outbox.wake
      yield* TestClock.adjust("1 second")
      yield* migrations["2026101801_framework_outbox"]

      yield* outbox.enqueue(Greeting, { to: "after the failure" })
      yield* outbox.wake
      yield* TestClock.adjust("1 second")

      assert.deepStrictEqual(yield* delivered, ["after the failure"])
    }).pipe(Effect.scoped, Effect.provide(withFailures(0)))
  )

  it.effect(
    "sleeps until it is woken or the next retry is due, and with nothing pending only a wake ends the wait",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const outbox = yield* Outbox

        const idle = yield* Effect.forkChild(outbox.waitForWork)
        yield* TestClock.adjust("1 hour")
        const stillIdle = idle.pollUnsafe()
        yield* outbox.wake
        yield* Fiber.join(idle)

        yield* outbox.enqueue(Greeting, { to: "Shane" })
        yield* outbox.deliverDue
        const retrying = yield* Effect.forkChild(outbox.waitForWork)
        yield* TestClock.adjust("29 seconds")
        const early = retrying.pollUnsafe()
        yield* TestClock.adjust("1 second")
        yield* Fiber.join(retrying)

        assert.isUndefined(stillIdle)
        assert.isUndefined(early)
        assert.strictEqual(yield* outbox.deliverDue, 1)
        assert.deepStrictEqual(yield* delivered, ["Shane"])
      }).pipe(Effect.provide(withFailures(1)))
  )
})
