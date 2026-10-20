import { assert, describe, it } from "@effect/vitest"
import { DateTime, Effect } from "effect"
import { asActor, at, atNow, givenCategory, givenHabit, now, signedIn, TestServices } from "../../../test/support.ts"
import { Target } from "../../domains/catalogue/Habit.ts"
import { Day } from "../../kernel/Day.ts"
import { DeviceId, EntryId, HabitId } from "../../kernel/Ids.ts"
import { listHabits, updateHabit } from "../habits/handlers.ts"
import { getCounts, historyDays, logHabit, syncEntries, undoEntry, undoLast } from "./handlers.ts"

const missingHabit = HabitId.make("01900000-0000-7000-8000-000000000002")

const setUp = Effect.gen(function* () {
  yield* atNow
  const actor = yield* signedIn
  const fitness = yield* givenCategory(actor.userId)
  const gym = yield* givenHabit(actor.userId, fitness)
  const water = yield* givenHabit(actor.userId, fitness, "Water", { measure: "count", target: Target.make(3) })
  const alcohol = yield* givenHabit(actor.userId, fitness, "Alcohol", { kind: "avoid" })

  return { actor, gym, water, alcohol, run: asActor(actor) }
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

  it.effect("logging a day before a habit was tracked moves its start back to that day", () =>
    Effect.gen(function* () {
      const { gym, run } = yield* setUp
      const trackedSince = Effect.map(
        listHabits.run({}).pipe(run),
        (catalogue) => catalogue.habits.find((habit) => habit.id === gym.id)?.trackedSince
      )

      yield* logHabit.run({ habitId: gym.id, forDay: Day.make("2026-10-01") }).pipe(run)
      const moved = yield* trackedSince
      yield* logHabit.run({ habitId: gym.id, forDay: Day.make("2026-10-05") }).pipe(run)

      assert.strictEqual(gym.trackedSince, "2026-10-18")
      assert.strictEqual(moved, "2026-10-01")
      assert.strictEqual(yield* trackedSince, "2026-10-01")
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("counts reach back to the earliest day a habit was tracked, past the usual window", () =>
    Effect.gen(function* () {
      const { alcohol, run } = yield* setUp
      yield* updateHabit.run({ habitId: alcohol.id, trackedSince: Day.make("2025-01-01") }).pipe(run)
      yield* logHabit.run({ habitId: alcohol.id, forDay: Day.make("2025-02-01") }).pipe(run)

      const counts = yield* getCounts.run({}).pipe(run)

      assert.strictEqual(counts.from, "2025-01-01")
      assert.deepInclude(
        counts.counts.map((row) => row.day),
        Day.make("2025-02-01")
      )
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

  it.effect("take one tap a day for a checkbox or an avoided habit, and up to the target for a count", () =>
    Effect.gen(function* () {
      const { gym, water, alcohol, run } = yield* setUp
      const tap = (habitId: typeof gym.id) =>
        logHabit.run({ habitId }).pipe(
          run,
          Effect.map(() => "logged"),
          Effect.catchTag("DayFull", () => Effect.succeed("full"))
        )

      const gymTaps = yield* Effect.all([tap(gym.id), tap(gym.id)])
      const slips = yield* Effect.all([tap(alcohol.id), tap(alcohol.id)])
      const cups = yield* Effect.all([tap(water.id), tap(water.id), tap(water.id), tap(water.id)])

      assert.deepStrictEqual(gymTaps, ["logged", "full"])
      assert.deepStrictEqual(slips, ["logged", "full"])
      assert.deepStrictEqual(cups, ["logged", "logged", "logged", "full"])
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("undo the last tap of today, or a specific entry", () =>
    Effect.gen(function* () {
      const { water, run } = yield* setUp
      const first = yield* logHabit.run({ habitId: water.id }).pipe(run)
      yield* logHabit.run({ habitId: water.id }).pipe(run)
      const old = yield* logHabit.run({ habitId: water.id, forDay: Day.make("2026-10-10") }).pipe(run)

      yield* undoLast.run({ habitId: water.id }).pipe(run)
      yield* undoEntry.run({ retracts: old.id }).pipe(run)
      const counts = yield* getCounts.run({}).pipe(run)
      const nothing = yield* undoLast.run({ habitId: water.id, forDay: Day.make("2026-10-10") }).pipe(run, Effect.flip)

      assert.deepStrictEqual(
        counts.counts.map((row) => `${row.day} ${row.count}`),
        ["2026-10-18 1"]
      )
      assert.strictEqual(nothing._tag, "NothingToUndo")
      assert.strictEqual(first.kind, "done")
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("count the last 26 weeks by default, back to an earlier logged day, and any window when asked", () =>
    Effect.gen(function* () {
      const { gym, run } = yield* setUp
      const fresh = yield* getCounts.run({}).pipe(run)
      yield* logHabit.run({ habitId: gym.id, forDay: Day.make("2026-04-01") }).pipe(run)
      yield* logHabit.run({ habitId: gym.id, forDay: Day.make("2026-10-01") }).pipe(run)

      const recent = yield* getCounts.run({}).pipe(run)
      const window = yield* getCounts.run({ from: Day.make("2026-01-01"), to: Day.make("2026-06-30") }).pipe(run)

      assert.strictEqual(fresh.from, "2026-04-19")
      assert.strictEqual(historyDays, 182)
      assert.strictEqual(recent.today, "2026-10-18")
      assert.strictEqual(recent.to, "2026-10-18")
      assert.strictEqual(recent.from, "2026-04-01")
      assert.deepStrictEqual(
        recent.counts.map((row) => row.day),
        ["2026-04-01", "2026-10-01"]
      )
      assert.deepStrictEqual(
        window.counts.map((row) => row.day),
        ["2026-04-01"]
      )
    }).pipe(Effect.provide(TestServices))
  )

  it.effect(
    "a device's queued taps and undos are applied once each, in order, and refusals are reported, not fatal",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const actor = yield* signedIn
        const run = asActor(actor)
        const fitness = yield* givenCategory(actor.userId)
        const gym = yield* givenHabit(actor.userId, fitness)
        const water = yield* givenHabit(actor.userId, fitness, "Water", { measure: "count", target: Target.make(3) })
        const deviceId = DeviceId.make("01900000-0000-7000-8000-00000000d001")
        const occurredAt = DateTime.makeUnsafe("2026-10-18T15:00:00Z")
        const entry = (tag: "Log" | "UndoLast", habitId: HabitId, n: number, forDay = Day.make("2026-10-18")) => ({
          _tag: tag,
          entryId: EntryId.make(`01900000-0000-7000-8000-0000000e00${String(n).padStart(2, "0")}`),
          habitId,
          forDay,
          occurredAt,
          deviceId
        })
        const queued = [
          entry("Log", gym.id, 1),
          entry("Log", gym.id, 2),
          entry("Log", water.id, 3),
          entry("Log", water.id, 4),
          entry("UndoLast", water.id, 5),
          entry("UndoLast", gym.id, 6, Day.make("2026-10-17")),
          entry("Log", gym.id, 7, Day.make("2026-10-19"))
        ]

        const first = yield* syncEntries.run({ entries: queued }).pipe(run)
        const again = yield* syncEntries.run({ entries: queued }).pipe(run)

        assert.deepStrictEqual(
          first.results.map((result) => result.reason),
          [null, "DayFull", null, null, null, "NothingToUndo", "FutureDay"]
        )
        assert.deepStrictEqual(
          again.results.map((result) => result.applied),
          [true, false, true, true, true, false, false]
        )
        assert.deepStrictEqual(again.counts, first.counts)
        assert.deepStrictEqual(
          first.counts.counts.map((count) => [count.habitId === gym.id ? "gym" : "water", count.count]),
          [
            ["gym", 1],
            ["water", 1]
          ]
        )
      }).pipe(Effect.provide(TestServices))
  )

  it.effect("an undo sent twice with the same id is recorded once", () =>
    Effect.gen(function* () {
      const { gym, run } = yield* setUp
      const tap = yield* logHabit.run({ habitId: gym.id }).pipe(run)
      const entryId = EntryId.make("01900000-0000-7000-8000-0000000e0f01")

      const first = yield* undoEntry.run({ retracts: tap.id, entryId }).pipe(run)
      const again = yield* undoEntry.run({ retracts: tap.id, entryId }).pipe(run)

      assert.deepStrictEqual(again, first)
    }).pipe(Effect.provide(TestServices))
  )
})
