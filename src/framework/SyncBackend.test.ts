import { assert, describe, it } from "@effect/vitest"
import { EventSequenceNumber } from "@livestore/common/schema"
import type { LiveStoreEvent } from "@livestore/common/schema"
import { Effect, Exit, Fiber, Layer, Option, Ref, Stream, SubscriptionRef } from "effect"
import { FetchHttpClient } from "effect/http"
import { KeyValueStore } from "effect/persistence"
import { TestClock } from "effect/testing"
import { backend, behind, offline } from "./SyncBackend.ts"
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

const server = "server-1"

const noPush: Transport["send"] = () => Effect.succeed({ backendId: server })

const connected = (transport: Transport) =>
  backend(Effect.succeed(transport))({ storeId: "user", clientId: "phone", payload: undefined })

describe("SyncBackend", () => {
  it.effect("pages carry how many events remain, and a cursor resumes after its event", () =>
    Effect.gen(function* () {
      const seen = yield* Ref.make<ReadonlyArray<number>>([])
      const sync = yield* connected({
        pull: (_storeId, after) =>
          Stream.fromIterable([
            { batch: [event(after + 1)], remaining: 1, backendId: server },
            { batch: [event(after + 2)], remaining: 0, backendId: server }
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
      const live = yield* connected({
        pull: () => Stream.make({ batch: [], remaining: 0, backendId: server }),
        send: noPush
      })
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
        pull: () => Stream.make({ batch: [], remaining: 0, backendId: server }),
        send: () =>
          Effect.flatMap(
            Ref.updateAndGet(attempts, (count) => count + 1),
            (count) => (count < 3 ? Effect.fail(offline("down")) : Effect.succeed({ backendId: server }))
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
      const ahead = yield* connected({
        pull: () => Stream.empty,
        send: () => Effect.fail(new SyncRejected({ reason: "ServerAhead", head: 7 }))
      })
      const malformed = yield* connected({
        pull: () => Stream.empty,
        send: () => Effect.fail(new SyncRejected({ reason: "BadBatch", head: 7 }))
      })

      const { push: pushBehind } = ahead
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

  it.effect("a server with a different id, or one that is behind the phone, makes the phone start over", () =>
    Effect.gen(function* () {
      const answers = yield* Ref.make(["server-1", "server-2"])
      const next = Effect.flatMap(
        Ref.getAndUpdate(answers, (all) => all.slice(1)),
        (all) => Effect.succeed(all[0] ?? "")
      )
      const replaced = yield* connected({
        pull: () => Stream.fromEffect(Effect.map(next, (backendId) => ({ batch: [], remaining: 0, backendId }))),
        send: () => Effect.map(next, (backendId) => ({ backendId }))
      })
      const restored = yield* connected({
        pull: () => Stream.fail(new SyncRejected({ reason: "Behind", head: 2 })),
        send: () => Effect.fail(new SyncRejected({ reason: "Behind", head: 2 }))
      })
      const { push: pushReplaced } = replaced
      const { push: pushRestored } = restored

      yield* Stream.runDrain(replaced.pull(Option.none()))
      const changed = yield* pushReplaced([event(1)]).pipe(Effect.flip)
      const pulledBehind = yield* Stream.runDrain(restored.pull(Option.none())).pipe(Effect.flip)
      const pushedBehind = yield* pushRestored([event(5)]).pipe(Effect.flip)

      assert.deepStrictEqual(changed._tag === "BackendIdMismatchError" ? [changed.expected, changed.received] : [], [
        "server-1",
        "server-2"
      ])
      assert.strictEqual(pulledBehind._tag === "BackendIdMismatchError" ? pulledBehind.received : "", behind)
      assert.strictEqual(pushedBehind._tag === "BackendIdMismatchError" ? pushedBehind.received : "", behind)
    }).pipe(Effect.scoped, Effect.provide(Env))
  )

  it.effect("the server's id is remembered across restarts of the phone", () =>
    Effect.gen(function* () {
      const kv = yield* KeyValueStore.KeyValueStore
      yield* kv.set("habits.backendId", "server-0")
      const sync = yield* connected({
        pull: () => Stream.make({ batch: [], remaining: 0, backendId: server }),
        send: noPush
      })

      const reset = yield* Stream.runDrain(sync.pull(Option.none())).pipe(Effect.flip)

      assert.strictEqual(reset._tag, "BackendIdMismatchError")
    }).pipe(Effect.scoped, Effect.provide(Env))
  )
})
