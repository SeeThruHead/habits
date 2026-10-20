import { BrowserCrypto } from "@effect/platform-browser"
import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Option } from "effect"
import { KeyValueStore } from "effect/persistence"
import { ApiClient } from "../api/ApiClient.ts"
import { LocalLog } from "../api/LocalLog.ts"
import * as Sample from "../sample/sample.ts"
import * as Commands from "./commands.ts"

const unreachable = "http://127.0.0.1:9"

const Phone = Layer.mergeAll(
  LocalLog.layer.pipe(Layer.provide([KeyValueStore.layerMemory, BrowserCrypto.layer])),
  ApiClient.layer(unreachable),
  BrowserCrypto.layer
)

const data = Sample.data()

describe("offline", () => {
  it.effect("the phone keeps one device id, and its queue until entries are acknowledged", () =>
    Effect.gen(function* () {
      const habitId = data.catalogue.habits[0]?.id
      if (habitId === undefined) return assert.fail("sample has habits")
      const local = yield* LocalLog
      const first = yield* local.deviceId
      const again = yield* local.deviceId

      yield* Commands.Tap({ habitId, forDay: Sample.today, undo: false }).effect
      const queued = yield* local.pending
      yield* local.acknowledge(queued.map((entry) => entry.entryId))

      assert.strictEqual(first, again)
      assert.lengthOf(queued, 1)
      assert.strictEqual(queued[0]?.deviceId, first)
      assert.lengthOf(yield* local.pending, 0)
    }).pipe(Effect.provide(Phone))
  )

  it.effect("a tap with no server is kept and reported as offline", () =>
    Effect.gen(function* () {
      const habitId = data.catalogue.habits[0]?.id
      if (habitId === undefined) return assert.fail("sample has habits")

      const tapped = yield* Commands.Tap({ habitId, forDay: Sample.today, undo: true }).effect
      const local = yield* LocalLog

      assert.strictEqual(tapped._tag, "WentOffline")
      assert.deepStrictEqual(
        (yield* local.pending).map((entry) => entry._tag),
        ["UndoLast"]
      )
    }).pipe(Effect.provide(Phone))
  )

  it.effect("with no server the app opens from what the phone saved, and says so; with nothing saved it can't", () =>
    Effect.gen(function* () {
      const local = yield* LocalLog
      const nothing = yield* Commands.LoadAll().effect
      yield* local.save(data)
      const saved = yield* Commands.LoadAll().effect

      assert.strictEqual(nothing._tag, "Failed")
      assert.strictEqual(saved._tag, "LoadedOffline")
      assert.isTrue(Option.isSome(yield* local.saved))
    }).pipe(Effect.provide(Phone))
  )
})
