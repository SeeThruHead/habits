import { assert, describe, it } from "@effect/vitest";
import { DateTime, Effect } from "effect";
import { TestClock } from "effect/testing";
import { asActor, atNow, now, signedIn, TestServices } from "../../../test/support.ts";
import { CategoryName, Color, HabitName } from "../../domains/catalogue/model.ts";
import { Day } from "../../kernel/Day.ts";
import { DeviceId, EntryId, HabitId } from "../../kernel/Ids.ts";
import { createCategory, createHabit } from "../habits/handlers.ts";
import { logHabit, undoEntry } from "./handlers.ts";

const phone = DeviceId.make("019a0000-0000-7000-8000-000000000001");
const firstEntry = EntryId.make("019a0000-0000-7000-8000-0000000000e1");
const undo = EntryId.make("019a0000-0000-7000-8000-0000000000e2");

const pushUps = Effect.gen(function* () {
  const fitness = yield* createCategory.run({
    name: CategoryName.make("Fitness"),
    color: Color.make("#3a7d44"),
  });

  return yield* createHabit.run({
    categoryId: fitness.id,
    name: HabitName.make("Push-ups"),
    kind: "do",
  });
});

const logToday = (habitId: HabitId, entryId: EntryId = firstEntry) =>
  logHabit.run({
    entryId,
    habitId,
    forDay: Day.make("2026-10-18"),
    occurredAt: now,
    deviceId: phone,
  });

describe("LogHabit", () => {
  it.effect("records a done entry for the day", () =>
    Effect.gen(function* () {
      yield* atNow;
      const actor = yield* signedIn;
      const entry = yield* Effect.gen(function* () {
        const habit = yield* pushUps;

        return yield* logToday(habit.id);
      }).pipe(asActor(actor));

      assert.strictEqual(entry.kind, "done");
      assert.strictEqual(entry.forDay, "2026-10-18");
      assert.isTrue(DateTime.Equivalence(entry.occurredAt, now));
    }).pipe(Effect.provide(TestServices)),
  );

  it.effect("records the same entry id once", () =>
    Effect.gen(function* () {
      yield* atNow;
      const actor = yield* signedIn;
      const [first, second] = yield* Effect.gen(function* () {
        const habit = yield* pushUps;

        return [yield* logToday(habit.id), yield* logToday(habit.id)] as const;
      }).pipe(asActor(actor));

      assert.deepStrictEqual(first, second);
    }).pipe(Effect.provide(TestServices)),
  );

  it.effect("fails with HabitNotFound for a habit the user does not own", () =>
    Effect.gen(function* () {
      yield* atNow;
      const actor = yield* signedIn;
      const error = yield* logToday(HabitId.make("019a0000-0000-7000-8000-0000000000ff")).pipe(
        asActor(actor),
        Effect.flip,
      );

      assert.strictEqual(error._tag, "HabitNotFound");
    }).pipe(Effect.provide(TestServices)),
  );

  it.effect("fails with FutureDay for a day after today in the user's time zone", () =>
    Effect.gen(function* () {
      yield* atNow;
      const actor = yield* signedIn;
      const error = yield* Effect.gen(function* () {
        const habit = yield* pushUps;

        return yield* logHabit.run({
          entryId: firstEntry,
          habitId: habit.id,
          forDay: Day.make("2026-10-19"),
          occurredAt: now,
          deviceId: phone,
        });
      }).pipe(asActor(actor), Effect.flip);

      assert.deepStrictEqual(error._tag === "FutureDay" ? [error.forDay, error.today] : [], [
        "2026-10-19",
        "2026-10-18",
      ]);
    }).pipe(Effect.provide(TestServices)),
  );

  it.effect("treats 1:30 AM in Toronto as the previous day because of the 2 AM cutoff", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(DateTime.toEpochMillis(DateTime.makeUnsafe("2026-10-18T05:30:00Z")));
      const actor = yield* signedIn;
      const error = yield* Effect.gen(function* () {
        const habit = yield* pushUps;

        return yield* logToday(habit.id);
      }).pipe(asActor(actor), Effect.flip);

      assert.deepStrictEqual(error._tag === "FutureDay" ? error.today : null, "2026-10-17");
    }).pipe(Effect.provide(TestServices)),
  );
});

describe("UndoEntry", () => {
  it.effect("records a retraction pointing at the original entry", () =>
    Effect.gen(function* () {
      yield* atNow;
      const actor = yield* signedIn;
      const retraction = yield* Effect.gen(function* () {
        const habit = yield* pushUps;
        yield* logToday(habit.id);

        return yield* undoEntry.run({
          entryId: undo,
          retracts: firstEntry,
          occurredAt: now,
          deviceId: phone,
        });
      }).pipe(asActor(actor));

      assert.strictEqual(retraction.kind, "retracted");
      assert.strictEqual(retraction.retracts, firstEntry);
      assert.strictEqual(retraction.forDay, "2026-10-18");
    }).pipe(Effect.provide(TestServices)),
  );

  it.effect("fails with EntryNotFound for an unknown entry", () =>
    Effect.gen(function* () {
      yield* atNow;
      const actor = yield* signedIn;
      const error = yield* undoEntry
        .run({ entryId: undo, retracts: firstEntry, occurredAt: now, deviceId: phone })
        .pipe(asActor(actor), Effect.flip);

      assert.strictEqual(error._tag, "EntryNotFound");
    }).pipe(Effect.provide(TestServices)),
  );
});
