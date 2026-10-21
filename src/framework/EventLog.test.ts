import { assert, describe, it } from "@effect/vitest"
import { EventSequenceNumber } from "@livestore/common/schema"
import type { LiveStoreEvent } from "@livestore/common/schema"
import { Effect, Exit, Fiber, Layer, Stream } from "effect"
import { SqlClient } from "effect/sql"
import { TestClock } from "effect/testing"
import { migrations } from "../app/migrations.ts"
import * as Database from "./Database.ts"
import { EventLog } from "./EventLog.ts"
import { EventLogRepo } from "./EventLogRepo.ts"

const event = (seq: number): LiveStoreEvent.Global.Encoded => ({
  name: "v1.Test",
  args: { seq },
  seqNum: EventSequenceNumber.Global.make(seq),
  parentSeqNum: EventSequenceNumber.Global.make(seq - 1),
  clientId: "phone",
  sessionId: "session"
})

const events = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => event(from + index))

const TestLayer = EventLog.layer.pipe(
  Layer.provide(EventLogRepo.layer),
  Layer.provideMerge(Database.layer({ filename: ":memory:", migrations }))
)

const seqs = (pages: ReadonlyArray<{ readonly batch: ReadonlyArray<LiveStoreEvent.Global.Encoded> }>) =>
  pages.flatMap((page) => page.batch.map((entry) => entry.seqNum))

describe("EventLog", () => {
  it.effect("takes only a batch that continues the store's chain, and each store has its own", () =>
    Effect.gen(function* () {
      const log = yield* EventLog

      const head = yield* log.append("a", events(1, 2))
      const again = yield* log.append("a", [event(2)]).pipe(Effect.flip)
      const gap = yield* log.append("a", [event(3), event(5)]).pipe(Effect.flip)
      const empty = yield* log.append("a", []).pipe(Effect.flip)
      const other = yield* log.append("b", [event(1)])

      assert.strictEqual(head, 2)
      assert.deepStrictEqual([again.reason, again.head], ["ServerAhead", 2])
      assert.strictEqual(gap.reason, "BadBatch")
      assert.strictEqual(empty.reason, "BadBatch")
      assert.strictEqual(other, 1)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("history comes in pages that say how many events are left", () =>
    Effect.gen(function* () {
      const log = yield* EventLog
      yield* log.append("a", events(1, 205))

      const pages = yield* Stream.runCollect(log.pull("a", 0, false))
      const later = yield* Stream.runCollect(log.pull("a", 204, false))

      assert.deepStrictEqual(
        pages.map((page) => [page.batch.length, page.remaining]),
        [
          [200, 5],
          [5, 0]
        ]
      )
      assert.deepStrictEqual(seqs(later), [205])
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("a live pull sends history, then each batch the store gets, and a heartbeat when it is quiet", () =>
    Effect.gen(function* () {
      const log = yield* EventLog
      yield* log.append("a", [event(1)])

      const pulling = yield* Effect.forkChild(
        Stream.runCollect(
          log.pull("a", 0, true).pipe(Stream.takeUntil((page) => page.batch.some((entry) => entry.seqNum === 3)))
        )
      )
      yield* Effect.yieldNow
      yield* log.append("b", [event(1)])
      yield* log.append("a", [event(2)])
      yield* TestClock.adjust("5 seconds")
      yield* log.append("a", [event(3)])
      const pages = yield* Fiber.join(pulling)

      assert.deepStrictEqual(seqs(pages), [1, 2, 3])
      assert.isTrue(pages.some((page) => page.batch.length === 0))
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("a database fault while appending is a defect, not a refusal", () =>
    Effect.gen(function* () {
      const log = yield* EventLog
      const sql = yield* SqlClient.SqlClient
      yield* sql`DROP TABLE framework_events`

      assert.isTrue(Exit.hasDies(yield* log.append("a", [event(1)]).pipe(Effect.exit)))
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("a phone ahead of the log, as after a restore from an older backup, is told it is ahead", () =>
    Effect.gen(function* () {
      const log = yield* EventLog
      yield* log.append("a", [event(1)])

      const pulled = yield* Stream.runCollect(log.pull("a", 3, false)).pipe(Effect.flip)
      const pushed = yield* log.append("a", [event(4)]).pipe(Effect.flip)

      assert.deepStrictEqual([pulled.reason, pulled.head], ["Behind", 1])
      assert.strictEqual(pushed.reason, "Behind")
      assert.isString(log.backendId)
      assert.deepStrictEqual(
        (yield* Stream.runCollect(log.pull("a", 0, false))).map((page) => page.backendId),
        [log.backendId]
      )
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("the backend id is made once and kept", () =>
    Effect.gen(function* () {
      const repo = yield* EventLogRepo

      const first = yield* repo.backendId
      const second = yield* repo.backendId

      assert.match(first, /^[0-9a-f]{32}$/)
      assert.strictEqual(second, first)
    }).pipe(
      Effect.provide(EventLogRepo.layer.pipe(Layer.provideMerge(Database.layer({ filename: ":memory:", migrations }))))
    )
  )
})
