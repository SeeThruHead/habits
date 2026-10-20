import { assert, describe, it } from "@effect/vitest"
import { DateTime, Effect, Exit, Layer } from "effect"
import { atNow, Infrastructure, now, breakStoreTable } from "../../../test/support.ts"
import { Day } from "../../kernel/Day.ts"
import { DeviceId, EntryId, HabitId, UserId } from "../../kernel/Ids.ts"
import { newId } from "../../kernel/NewId.ts"
import { Tracking } from "./Tracking.ts"

const TestLayer = Tracking.layer.pipe(Layer.provideMerge(Infrastructure))

const userId = UserId.make("01900000-0000-7000-8000-0000000000aa")
const gym = HabitId.make("01900000-0000-7000-8000-0000000000c1")
const read = HabitId.make("01900000-0000-7000-8000-0000000000c2")
const device = DeviceId.make("01900000-0000-7000-8000-0000000000d1")
const today = Day.make("2026-10-18")
const yesterday = Day.make("2026-10-17")

const done = Effect.fnUntraced(function* (habitId: HabitId, forDay: Day, minutes = 0, limit = 10) {
  const tracking = yield* Tracking

  return yield* tracking.recordDone(userId, {
    entryId: yield* newId(EntryId),
    habitId,
    forDay,
    occurredAt: DateTime.add(now, { minutes }),
    deviceId: device,
    today,
    limit
  })
})

const undo = Effect.fnUntraced(function* (habitId: HabitId, forDay: Day) {
  const tracking = yield* Tracking

  return yield* tracking.undoLast(userId, {
    entryId: yield* newId(EntryId),
    habitId,
    forDay,
    occurredAt: DateTime.add(now, { hours: 1 }),
    deviceId: device
  })
})

const counts = Effect.fnUntraced(function* (from: Day, to: Day) {
  const tracking = yield* Tracking

  return (yield* tracking.dayCounts(userId, { from, to })).map(
    (row) => `${row.habitId === gym ? "gym" : "read"} ${row.day} ${row.count}`
  )
})

describe("Tracking", () => {
  it.effect("records taps and counts them per habit per day", () =>
    Effect.gen(function* () {
      yield* atNow
      yield* done(gym, today)
      yield* done(gym, today, 1)
      yield* done(read, yesterday)

      assert.deepStrictEqual(yield* counts(yesterday, today), ["read 2026-10-17 1", "gym 2026-10-18 2"])
      assert.deepStrictEqual(yield* counts(today, today), ["gym 2026-10-18 2"])
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("refuses a day after today", () =>
    Effect.gen(function* () {
      yield* atNow
      const error = yield* done(gym, Day.make("2026-10-19")).pipe(Effect.flip)

      assert.strictEqual(error._tag, "FutureDay")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("recording the same entry twice keeps one", () =>
    Effect.gen(function* () {
      yield* atNow
      const tracking = yield* Tracking
      const entry = {
        entryId: yield* newId(EntryId),
        habitId: gym,
        forDay: today,
        occurredAt: now,
        deviceId: device,
        today,
        limit: 1
      }

      yield* tracking.recordDone(userId, entry)
      yield* tracking.recordDone(userId, entry)

      assert.lengthOf(yield* tracking.history(userId, gym), 1)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("a day takes no more taps than the habit's limit, and an undo makes room again", () =>
    Effect.gen(function* () {
      yield* atNow
      yield* done(gym, today, 0, 1)

      const full = yield* done(gym, today, 1, 1).pipe(Effect.flip)
      yield* undo(gym, today)
      yield* done(gym, today, 2, 1)

      assert.strictEqual(full._tag, "DayFull")
      assert.strictEqual(full.message, "That's already logged for that day")
      assert.deepStrictEqual(yield* counts(today, today), ["gym 2026-10-18 1"])
      yield* done(gym, today, 3, 2)
      assert.include((yield* done(gym, today, 4, 2).pipe(Effect.flip)).message, "2 times")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("undo last removes the most recent tap of that day only", () =>
    Effect.gen(function* () {
      yield* atNow
      const first = yield* done(gym, today)
      const second = yield* done(gym, today, 5)
      yield* done(gym, yesterday)

      const retraction = yield* undo(gym, today)

      assert.strictEqual(retraction.retracts, second.id)
      assert.strictEqual(retraction.kind, "retracted")
      assert.deepStrictEqual(yield* counts(yesterday, today), ["gym 2026-10-17 1", "gym 2026-10-18 1"])

      const again = yield* undo(gym, today)
      assert.strictEqual(again.retracts, first.id)
      assert.deepStrictEqual(yield* counts(today, today), [])
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("there is nothing to undo on an empty day", () =>
    Effect.gen(function* () {
      yield* atNow
      const error = yield* undo(gym, today).pipe(Effect.flip)

      assert.strictEqual(error._tag, "NothingToUndo")
      assert.isString(error.message)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("retracts a specific entry, but never an undo or an unknown entry", () =>
    Effect.gen(function* () {
      yield* atNow
      const tracking = yield* Tracking
      const entry = yield* done(gym, today)
      const retract = Effect.fnUntraced(function* (retracts: EntryId) {
        return yield* tracking.retract(userId, {
          entryId: yield* newId(EntryId),
          retracts,
          occurredAt: now,
          deviceId: device
        })
      })

      const retraction = yield* retract(entry.id)
      const undoOfUndo = yield* retract(retraction.id).pipe(Effect.flip)
      const unknown = yield* retract(EntryId.make("01900000-0000-7000-8000-0000000000ff")).pipe(Effect.flip)

      assert.strictEqual(retraction.forDay, today)
      assert.strictEqual(undoOfUndo._tag, "NotUndoable")
      assert.isString(undoOfUndo.message)
      assert.strictEqual(unknown._tag, "EntryNotFound")
      assert.lengthOf(yield* tracking.history(userId, gym), 2)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("repository failures surface as defects", () =>
    Effect.gen(function* () {
      yield* atNow
      yield* breakStoreTable(userId, "tracking_entries")

      assert.isTrue(Exit.hasDies(yield* done(gym, today).pipe(Effect.exit)))
    }).pipe(Effect.provide(TestLayer))
  )
})
