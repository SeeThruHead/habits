import { DateTime, Effect } from "effect";
import { Catalogue } from "../../domains/catalogue/Catalogue.ts";
import { Identity } from "../../domains/identity/Identity.ts";
import { Tracking } from "../../domains/tracking/Tracking.ts";
import * as Handler from "../../framework/Handler.ts";
import { Actor } from "../../kernel/Actor.ts";
import { dayOf } from "../../kernel/Day.ts";
import { LogHabit, UndoEntry } from "./contract.ts";

export const logHabit = Handler.make(
  LogHabit,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor;
    const catalogue = yield* Catalogue;
    const identity = yield* Identity;
    const tracking = yield* Tracking;

    const habit = yield* catalogue.requireHabit(actor.userId, input.habitId);
    const clock = yield* identity.dayClock(actor.userId);
    const now = yield* DateTime.now;

    return yield* tracking.recordDone(actor.userId, {
      entryId: input.entryId,
      habitId: habit.id,
      forDay: input.forDay,
      occurredAt: input.occurredAt,
      deviceId: input.deviceId,
      today: dayOf(now, clock),
    });
  }),
);

export const undoEntry = Handler.make(
  UndoEntry,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor;
    const tracking = yield* Tracking;

    return yield* tracking.retract(actor.userId, input);
  }),
);
