import { assert, describe, it } from "@effect/vitest"
import { Effect, Fiber, Stream } from "effect"
import { TestClock } from "effect/testing"
import { withHeartbeat } from "./SyncRoutes.ts"

describe("SyncRoutes", () => {
  it.effect("a quiet live pull gets an empty page every 5 seconds, so proxies don't close it", () =>
    Effect.gen(function* () {
      const pulling = yield* Effect.forkChild(
        Stream.runCollect(withHeartbeat(Stream.never, "server-1").pipe(Stream.take(3)))
      )
      yield* Effect.yieldNow
      yield* TestClock.adjust("5 seconds")
      yield* TestClock.adjust("5 seconds")
      const pages = yield* Fiber.join(pulling)

      assert.deepStrictEqual(
        pages.map((page) => [page.batch.length, page.backendId]),
        [
          [0, "server-1"],
          [0, "server-1"],
          [0, "server-1"]
        ]
      )
    })
  )

  it.effect("the heartbeat stops when the pull ends", () =>
    Effect.gen(function* () {
      const pages = yield* Stream.runCollect(withHeartbeat(Stream.empty, "server-1"))

      assert.isAtMost(pages.length, 1)
    })
  )
})
