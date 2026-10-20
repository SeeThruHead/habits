import { assert, describe, it } from "@effect/vitest"
import { DateTime, Effect, Layer } from "effect"
import { TestClock } from "effect/testing"
import { Phone, seeded } from "../../../test/phone.ts"
import { Tracking } from "../../domains/tracking/Tracking.ts"
import { countOn } from "../../domains/tracking/DayCount.ts"
import { ApiClient } from "../api/ApiClient.ts"
import { LocalLog } from "../api/LocalLog.ts"
import * as Sample from "../sample/sample.ts"
import * as Commands from "./commands.ts"

const unreachable = "http://127.0.0.1:9"

const Offline = Layer.mergeAll(Phone, ApiClient.layer(unreachable))

const data = Sample.data()

const userId = data.profile.profile.userId

const onSampleDay = TestClock.setTime(DateTime.toEpochMillis(DateTime.makeUnsafe("2026-10-18T16:00:00Z")))

const stretch = data.catalogue.habits.find((habit) => habit.name === "Stretch")

describe("offline", () => {
  it.effect("a tap with no server counts at once and is kept in the phone's store with this device's id", () =>
    Effect.gen(function* () {
      if (stretch === undefined) return assert.fail("sample has Stretch")
      yield* onSampleDay
      yield* seeded(userId, data.catalogue)
      const local = yield* LocalLog
      const device = yield* local.deviceId

      const tapped = yield* Commands.Tap({ habitId: stretch.id, forDay: Sample.today, undo: false }).effect
      const tracking = yield* Tracking
      const history = yield* tracking.history(userId, stretch.id)

      assert.strictEqual(tapped._tag, "StoreChanged")
      if (tapped._tag !== "StoreChanged") return
      assert.strictEqual(countOn(tapped.counts.counts, stretch.id, Sample.today), 1)
      assert.deepStrictEqual(
        history.map((entry) => entry.deviceId),
        [device]
      )
      assert.strictEqual(yield* local.deviceId, device)
    }).pipe(Effect.provide(Offline))
  )

  it.effect("an undo with nothing to undo changes nothing", () =>
    Effect.gen(function* () {
      if (stretch === undefined) return assert.fail("sample has Stretch")
      yield* onSampleDay
      yield* seeded(userId, data.catalogue)

      const undone = yield* Commands.Tap({ habitId: stretch.id, forDay: Sample.today, undo: true }).effect

      assert.strictEqual(undone._tag, "StoreChanged")
      if (undone._tag !== "StoreChanged") return
      assert.strictEqual(countOn(undone.counts.counts, stretch.id, Sample.today), 0)
    }).pipe(Effect.provide(Offline))
  )

  it.effect(
    "with no server the app opens from the saved profile and the phone's store; with nothing saved it can't",
    () =>
      Effect.gen(function* () {
        const local = yield* LocalLog
        const nothing = yield* Commands.LoadAll().effect
        yield* seeded(userId, data.catalogue)
        yield* local.saveProfile(data.profile)
        const saved = yield* Commands.LoadAll().effect

        assert.strictEqual(nothing._tag, "Failed")
        assert.strictEqual(saved._tag, "LoadedOffline")
        if (saved._tag !== "LoadedOffline") return
        assert.lengthOf(saved.data.catalogue.habits, data.catalogue.habits.length)
      }).pipe(Effect.provide(Offline))
  )
})
