import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { asActor, at, atNow, givenCategory, givenHabit, now, signedIn, TestServices } from "../../../test/support.ts"
import { Day } from "../../kernel/Day.ts"
import { DeviceId, EntryId, HabitId } from "../../kernel/Ids.ts"
import { getCounts, historyDays, logHabit, undoEntry, undoLast } from "./handlers.ts"

const missingHabit = HabitId.make("01900000-0000-7000-8000-000000000002")

const setUp = Effect.gen(function* () {
  yield* atNow
  const actor = yield* signedIn
  const fitness = yield* givenCategory(actor.userId)
  const gym = yield* givenHabit(actor.userId, fitness)

  return { actor, gym, run: asActor(actor) }
})

describe("log handlers", () => {
  it.effect("log today by default and on a past day when asked", () =>
    Effect.gen(function* () {
      const { gym, run } = yield* setUp

      const today = yield* logHabit.run({ habitId: gym.id }).pipe(run)
      const past = yield* logHabit.run({ habitId: gym.id, forDay: Day.make("2026-10-01") }).pipe(run)

      assert.strictEqual(today.forDay, "2026-10-18")
      assert.strictEqual(past.forDay, "2026-10-01")
      assert.strictEqual(today.habitId, gym.id)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("count the day the user is living in, not the UTC date", () =>
    Effect.gen(function* () {
      const { gym, run } = yield* setUp
      yield* at("2026-10-19T05:30:00Z")

      const entry = yield* logHabit.run({ habitId: gym.id }).pipe(run)

      assert.strictEqual(entry.forDay, "2026-10-18")
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("keep the caller's ids so a retried tap is recorded once", () =>
    Effect.gen(function* () {
      const { gym, run } = yield* setUp
      const tap = {
        habitId: gym.id,
        entryId: EntryId.make("01900000-0000-7000-8000-0000000000e1"),
        deviceId: DeviceId.make("01900000-0000-7000-8000-0000000000d1"),
        occurredAt: now
      }

      const first = yield* logHabit.run(tap).pipe(run)
      const second = yield* logHabit.run(tap).pipe(run)
      const counts = yield* getCounts.run({}).pipe(run)

      assert.deepStrictEqual(first, second)
      assert.deepStrictEqual(
        counts.counts.map((row) => row.count),
        [1]
      )
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("refuse unknown habits and future days", () =>
    Effect.gen(function* () {
      const { gym, run } = yield* setUp

      const unknown = yield* logHabit.run({ habitId: missingHabit }).pipe(run, Effect.flip)
      const future = yield* logHabit.run({ habitId: gym.id, forDay: Day.make("2026-10-19") }).pipe(run, Effect.flip)
      const undoUnknown = yield* undoLast.run({ habitId: missingHabit }).pipe(run, Effect.flip)

      assert.strictEqual(unknown._tag, "HabitNotFound")
      assert.strictEqual(future._tag, "FutureDay")
      assert.strictEqual(undoUnknown._tag, "HabitNotFound")
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("undo the last tap of today, or a specific entry", () =>
    Effect.gen(function* () {
      const { gym, run } = yield* setUp
      const first = yield* logHabit.run({ habitId: gym.id }).pipe(run)
      yield* logHabit.run({ habitId: gym.id }).pipe(run)
      const old = yield* logHabit.run({ habitId: gym.id, forDay: Day.make("2026-10-10") }).pipe(run)

      yield* undoLast.run({ habitId: gym.id }).pipe(run)
      yield* undoEntry.run({ retracts: old.id }).pipe(run)
      const counts = yield* getCounts.run({}).pipe(run)
      const nothing = yield* undoLast.run({ habitId: gym.id, forDay: Day.make("2026-10-10") }).pipe(run, Effect.flip)

      assert.deepStrictEqual(
        counts.counts.map((row) => `${row.day} ${row.count}`),
        ["2026-10-18 1"]
      )
      assert.strictEqual(nothing._tag, "NothingToUndo")
      assert.strictEqual(first.kind, "done")
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("count the last 26 weeks by default and any window when asked", () =>
    Effect.gen(function* () {
      const { gym, run } = yield* setUp
      yield* logHabit.run({ habitId: gym.id, forDay: Day.make("2026-04-01") }).pipe(run)
      yield* logHabit.run({ habitId: gym.id, forDay: Day.make("2026-10-01") }).pipe(run)

      const recent = yield* getCounts.run({}).pipe(run)
      const window = yield* getCounts.run({ from: Day.make("2026-01-01"), to: Day.make("2026-06-30") }).pipe(run)

      assert.strictEqual(recent.today, "2026-10-18")
      assert.strictEqual(recent.to, "2026-10-18")
      assert.strictEqual(historyDays, 182)
      assert.strictEqual(recent.from, "2026-04-19")
      assert.deepStrictEqual(
        recent.counts.map((row) => row.day),
        ["2026-10-01"]
      )
      assert.deepStrictEqual(
        window.counts.map((row) => row.day),
        ["2026-04-01"]
      )
    }).pipe(Effect.provide(TestServices))
  )
})
