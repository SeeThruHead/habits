import { Context, DateTime, Effect, Layer, Option } from "effect";
import { isAfter } from "../../kernel/Day.ts";
import type { Day } from "../../kernel/Day.ts";
import type { DeviceId, EntryId, HabitId, UserId } from "../../kernel/Ids.ts";
import { TrackingRepo } from "./TrackingRepo.ts";
import { EntryNotFound, FutureDay } from "./model.ts";
import type { Entry } from "./model.ts";

export class Tracking extends Context.Service<
  Tracking,
  {
    recordDone(
      userId: UserId,
      input: {
        readonly entryId: EntryId;
        readonly habitId: HabitId;
        readonly forDay: Day;
        readonly occurredAt: DateTime.Utc;
        readonly deviceId: DeviceId;
        readonly today: Day;
      },
    ): Effect.Effect<Entry, FutureDay>;
    retract(
      userId: UserId,
      input: {
        readonly entryId: EntryId;
        readonly retracts: EntryId;
        readonly occurredAt: DateTime.Utc;
        readonly deviceId: DeviceId;
      },
    ): Effect.Effect<Entry, EntryNotFound>;
    history(userId: UserId, habitId: HabitId): Effect.Effect<ReadonlyArray<Entry>>;
  }
>()("habits/domains/tracking/Tracking") {
  static readonly layerNoDeps = Layer.effect(
    Tracking,
    Effect.gen(function* () {
      const repo = yield* TrackingRepo;

      const store = Effect.fnUntraced(function* (userId: UserId, entry: Entry) {
        const now = yield* DateTime.now;

        yield* repo.insertEntry(userId, entry, now);

        const stored = yield* repo.findEntry(userId, entry.id);
        if (Option.isNone(stored))
          return yield* Effect.die(`entry ${entry.id} vanished after insert`);

        return stored.value;
      }, Effect.orDie);

      const recordDone = Effect.fn("Tracking.recordDone")(function* (
        userId: UserId,
        input: {
          readonly entryId: EntryId;
          readonly habitId: HabitId;
          readonly forDay: Day;
          readonly occurredAt: DateTime.Utc;
          readonly deviceId: DeviceId;
          readonly today: Day;
        },
      ) {
        if (isAfter(input.forDay, input.today))
          return yield* new FutureDay({ forDay: input.forDay, today: input.today });

        return yield* store(userId, {
          id: input.entryId,
          habitId: input.habitId,
          kind: "done",
          forDay: input.forDay,
          occurredAt: input.occurredAt,
          deviceId: input.deviceId,
          retracts: null,
        });
      });

      const retract = Effect.fn("Tracking.retract")(function* (
        userId: UserId,
        input: {
          readonly entryId: EntryId;
          readonly retracts: EntryId;
          readonly occurredAt: DateTime.Utc;
          readonly deviceId: DeviceId;
        },
      ) {
        const original = yield* repo.findEntry(userId, input.retracts).pipe(Effect.orDie);
        if (Option.isNone(original)) return yield* new EntryNotFound({ entryId: input.retracts });

        return yield* store(userId, {
          id: input.entryId,
          habitId: original.value.habitId,
          kind: "retracted",
          forDay: original.value.forDay,
          occurredAt: input.occurredAt,
          deviceId: input.deviceId,
          retracts: input.retracts,
        });
      });

      const history = Effect.fn("Tracking.history")(function* (userId: UserId, habitId: HabitId) {
        return yield* repo.entriesFor(userId, habitId);
      }, Effect.orDie);

      return Tracking.of({ recordDone, retract, history });
    }),
  );

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(TrackingRepo.layer));
}
