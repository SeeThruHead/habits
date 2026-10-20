import { Context, DateTime, Effect, Layer, Option } from "effect"
import type { Day } from "../../kernel/Day.ts"
import type { DeviceId, EntryId, HabitId, UserId } from "../../kernel/Ids.ts"
import { TrackingRepo } from "./TrackingRepo.ts"
import { DayFull, EntryNotFound, FutureDay, NotUndoable, NothingToUndo } from "./Entry.ts"
import type { DayCount } from "./DayCount.ts"
import type { Entry } from "./Entry.ts"
import { canLog, isFuture } from "./Log.ts"

export type Done = {
  readonly entryId: EntryId
  readonly habitId: HabitId
  readonly forDay: Day
  readonly occurredAt: DateTime.Utc
  readonly deviceId: DeviceId
  readonly today: Day
  readonly limit: number
}

export type Retraction = {
  readonly entryId: EntryId
  readonly retracts: EntryId
  readonly occurredAt: DateTime.Utc
  readonly deviceId: DeviceId
}

export type UndoLast = {
  readonly entryId: EntryId
  readonly habitId: HabitId
  readonly forDay: Day
  readonly occurredAt: DateTime.Utc
  readonly deviceId: DeviceId
}

const retraction = (
  original: Entry,
  input: { readonly entryId: EntryId; readonly occurredAt: DateTime.Utc; readonly deviceId: DeviceId }
): Entry => ({
  id: input.entryId,
  habitId: original.habitId,
  kind: "retracted",
  forDay: original.forDay,
  occurredAt: input.occurredAt,
  deviceId: input.deviceId,
  retracts: original.id
})

export class Tracking extends Context.Service<
  Tracking,
  {
    recordDone(userId: UserId, input: Done): Effect.Effect<Entry, FutureDay | DayFull>
    retract(userId: UserId, input: Retraction): Effect.Effect<Entry, EntryNotFound | NotUndoable>
    undoLast(userId: UserId, input: UndoLast): Effect.Effect<Entry, NothingToUndo>
    dayCounts(userId: UserId, range: { readonly from: Day; readonly to: Day }): Effect.Effect<ReadonlyArray<DayCount>>
    history(userId: UserId, habitId: HabitId): Effect.Effect<ReadonlyArray<Entry>>
  }
>()("habits/domains/tracking/Tracking") {
  static readonly layerNoDeps = Layer.effect(
    Tracking,
    Effect.gen(function* () {
      const repo = yield* TrackingRepo

      const store = Effect.fnUntraced(function* (userId: UserId, entry: Entry, limit: number | null = null) {
        const now = yield* DateTime.now

        return yield* repo.insertEntry(userId, entry, now, limit)
      }, Effect.orDie)

      const recordDone = Effect.fn("Tracking.recordDone")(function* (userId: UserId, input: Done) {
        if (isFuture(input.forDay, input.today))
          return yield* new FutureDay({ forDay: input.forDay, today: input.today })
        const retried = yield* repo.findEntry(userId, input.entryId).pipe(Effect.orDie)
        if (Option.isSome(retried)) return retried.value
        const count = yield* repo.countOn(userId, input.habitId, input.forDay).pipe(Effect.orDie)
        if (!canLog(count, input.limit))
          return yield* new DayFull({ habitId: input.habitId, forDay: input.forDay, limit: input.limit })

        return yield* store(
          userId,
          {
            id: input.entryId,
            habitId: input.habitId,
            kind: "done",
            forDay: input.forDay,
            occurredAt: input.occurredAt,
            deviceId: input.deviceId,
            retracts: null
          },
          input.limit
        )
      })

      const retract = Effect.fn("Tracking.retract")(function* (userId: UserId, input: Retraction) {
        const retried = yield* repo.findEntry(userId, input.entryId).pipe(Effect.orDie)
        if (Option.isSome(retried)) return retried.value
        const original = yield* repo.findEntry(userId, input.retracts).pipe(Effect.orDie)
        if (Option.isNone(original)) return yield* new EntryNotFound({ entryId: input.retracts })
        if (original.value.kind === "retracted") return yield* new NotUndoable({ entryId: input.retracts })

        return yield* store(userId, retraction(original.value, input))
      })

      const undoLast = Effect.fn("Tracking.undoLast")(function* (userId: UserId, input: UndoLast) {
        const retried = yield* repo.findEntry(userId, input.entryId).pipe(Effect.orDie)
        if (Option.isSome(retried)) return retried.value
        const latest = yield* repo.latestActive(userId, input.habitId, input.forDay).pipe(Effect.orDie)
        if (Option.isNone(latest)) return yield* new NothingToUndo({ habitId: input.habitId, forDay: input.forDay })

        return yield* store(userId, retraction(latest.value, input))
      })

      const dayCounts = Effect.fn("Tracking.dayCounts")(function* (
        userId: UserId,
        range: { readonly from: Day; readonly to: Day }
      ) {
        return yield* repo.dayCounts(userId, range.from, range.to)
      }, Effect.orDie)

      const history = Effect.fn("Tracking.history")(function* (userId: UserId, habitId: HabitId) {
        return yield* repo.entriesFor(userId, habitId)
      }, Effect.orDie)

      return Tracking.of({ recordDone, retract, undoLast, dayCounts, history })
    })
  )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(TrackingRepo.layer))
}
