import { assert, describe, it } from "@effect/vitest"
import { EventSequenceNumber } from "@livestore/common/schema"
import type { LiveStoreEvent } from "@livestore/common/schema"
import { Effect, Exit, Fiber, Layer, Option, Ref, Stream, SubscriptionRef } from "effect"
import { FetchHttpClient } from "effect/http"
import { KeyValueStore } from "effect/persistence"
import { TestClock } from "effect/testing"
import { backend, offline } from "./SyncBackend.ts"
import type { Transport } from "./SyncBackend.ts"
import { SyncRejected } from "./SyncProtocol.ts"

const event = (seq: number): LiveStoreEvent.Global.Encoded => ({
  name: "v1.Test",
  args: {},
  seqNum: EventSequenceNumber.Global.make(seq),
  parentSeqNum: EventSequenceNumber.Global.make(seq - 1),
  clientId: "phone",
  sessionId: "session"
})

const Env = Layer.mergeAll(FetchHttpClient.layer, KeyValueStore.layerMemory)

const noPush: Transport["send"] = () => Effect.void

const connected = (transport: Transport) =>
  backend(Effect.succeed(transport))({ storeId: "user", clientId: "phone", payload: undefined })

describe("SyncBackend", () => {
  it.effect("pages carry how many events remain, and a cursor resumes after its event", () =>
    Effect.gen(function* () {
      const seen = yield* Ref.make<ReadonlyArray<number>>([])
      const sync = yield* connected({
        pull: (_storeId, after) =>
          Stream.fromIterable([
            { batch: [event(after + 1)], remaining: 1 },
            { batch: [event(after + 2)], remaining: 0 }
          ]).pipe(Stream.tap(() => Ref.update(seen, (all) => [...all, after]))),
        send: noPush
      })

      const items = yield* Stream.runCollect(
        sync.pull(Option.some({ eventSequenceNumber: EventSequenceNumber.Global.make(4), metadata: Option.none() }))
      )
      const fresh = yield* Stream.runCollect(sync.pull(Option.none()))

      assert.deepStrictEqual(
        items.map((item) => item.pageInfo._tag),
        ["MoreKnown", "NoMore"]
      )
      assert.deepStrictEqual(
        items.flatMap((item) => item.batch.map((entry) => entry.eventEncoded.seqNum)),
        [5, 6]
      )
      assert.strictEqual(fresh.length, 2)
      assert.deepStrictEqual(yield* Ref.get(seen), [4, 4, 0, 0])
      assert.isTrue(yield* SubscriptionRef.get(sync.isConnected))
      yield* sync.connect
      yield* sync.ping
      assert.strictEqual(sync.metadata.name, "habits")
    }).pipe(Effect.scoped, Effect.provide(Env))
  )

  it.effect("a live pull that ends is reported as offline so it is retried, and a refused pull is a defect", () =>
    Effect.gen(function* () {
      const live = yield* connected({ pull: () => Stream.make({ batch: [], remaining: 0 }), send: noPush })
      const refused = yield* connected({
        pull: () => Stream.fail(new SyncRejected({ reason: "WrongStore", head: 0 })),
        send: noPush
      })
      const unreachable = yield* connected({ pull: () => Stream.fail(offline("down")), send: noPush })

      const ended = yield* Stream.runCollect(live.pull(Option.none(), { live: true })).pipe(Effect.exit)
      const rejected = yield* Stream.runCollect(refused.pull(Option.none())).pipe(Effect.exit)
      const down = yield* Stream.runCollect(unreachable.pull(Option.none())).pipe(Effect.exit)

      assert.isTrue(Exit.isFailure(ended))
      assert.isFalse(yield* SubscriptionRef.get(live.isConnected))
      assert.isTrue(Exit.hasDies(rejected))
      assert.isTrue(Exit.isFailure(down))
    }).pipe(Effect.scoped, Effect.provide(Env))
  )

  it.effect("a push with no connection is retried until it goes through, and shows as offline meanwhile", () =>
    Effect.gen(function* () {
      const attempts = yield* Ref.make(0)
      const sync = yield* connected({
        pull: () => Stream.make({ batch: [], remaining: 0 }),
        send: () =>
          Effect.flatMap(
            Ref.updateAndGet(attempts, (count) => count + 1),
            (count) => (count < 3 ? Effect.fail(offline("down")) : Effect.void)
          )
      })
      yield* Stream.runDrain(sync.pull(Option.none()))

      const { push } = sync
      const pushing = yield* Effect.forkChild(push([event(1)]))
      yield* TestClock.adjust("2 seconds")
      const meanwhile = yield* SubscriptionRef.get(sync.isConnected)
      yield* TestClock.adjust("2 seconds")
      yield* Fiber.join(pushing)

      assert.isFalse(meanwhile)
      assert.strictEqual(yield* Ref.get(attempts), 3)
      assert.isTrue(yield* SubscriptionRef.get(sync.isConnected))
    }).pipe(Effect.scoped, Effect.provide(Env))
  )

  it.effect("a push behind the server asks LiveStore to rebase, and a malformed push is a defect", () =>
    Effect.gen(function* () {
      const behind = yield* connected({
        pull: () => Stream.empty,
        send: () => Effect.fail(new SyncRejected({ reason: "ServerAhead", head: 7 }))
      })
      const malformed = yield* connected({
        pull: () => Stream.empty,
        send: () => Effect.fail(new SyncRejected({ reason: "BadBatch", head: 7 }))
      })

      const { push: pushBehind } = behind
      const { push: pushMalformed } = malformed
      const rebase = yield* pushBehind([event(3)]).pipe(Effect.flip)
      const empty = yield* pushBehind([]).pipe(Effect.flip)
      const broken = yield* pushMalformed([event(3)]).pipe(Effect.exit)

      assert.strictEqual(rebase._tag, "ServerAheadError")
      if (rebase._tag !== "ServerAheadError") return
      assert.strictEqual(rebase.minimumExpectedNum, 8)
      assert.strictEqual(rebase.providedNum, 3)
      assert.strictEqual(empty._tag === "ServerAheadError" ? empty.providedNum : -1, 0)
      assert.isTrue(Exit.hasDies(broken))
    }).pipe(Effect.scoped, Effect.provide(Env))
  )
})
