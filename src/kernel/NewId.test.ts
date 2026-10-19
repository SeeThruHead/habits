import { BunCrypto } from "@effect/platform-bun"
import { assert, describe, it } from "@effect/vitest"
import { Effect, Schema } from "effect"
import { TestClock } from "effect/testing"
import { HabitId } from "./Ids.ts"
import { newId } from "./NewId.ts"

describe("newId", () => {
  it.effect("makes distinct version 7 ids that sort in creation order", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(1_760_000_000_000)
      const first = yield* newId(HabitId)
      yield* TestClock.adjust("1 millis")
      const second = yield* newId(HabitId)

      assert.isTrue(Schema.is(HabitId)(first))
      assert.strictEqual(first[14], "7")
      assert.notStrictEqual(first, second)
      assert.isTrue(first < second)
    }).pipe(Effect.provide(BunCrypto.layer))
  )
})
