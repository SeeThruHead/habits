import { assert, describe, it } from "@effect/vitest"
import { DateTime, Effect, Fiber, Ref } from "effect"
import { TestClock } from "effect/testing"
import {
  TestServices,
  asActor,
  at,
  atNow,
  breakTable,
  browserAt,
  givenCategory,
  givenHabit,
  now,
  rowCount,
  signedIn
} from "../../test/support.ts"
import { DisplayName, Subject } from "../domains/identity/Account.ts"
import { Identity } from "../domains/identity/Identity.ts"
import { MinuteOfDay, defaultReminders } from "../domains/identity/Preferences.ts"
import { updatePreferences } from "../features/account/handlers.ts"
import { enablePush } from "../features/notifications/handlers.ts"
import { Outbox } from "../framework/Outbox.ts"
import { step } from "./Reminders.ts"

const given = Effect.gen(function* () {
  yield* atNow
  const actor = yield* signedIn
  const health = yield* givenCategory(actor.userId, "Health")
  yield* givenHabit(actor.userId, health, "Vitamins")
  yield* enablePush.run(yield* browserAt("https://web.push.apple.com/phone")).pipe(asActor(actor))

  return { actor, cursor: yield* Ref.make(now) }
})

const pushes = Effect.flatMap(Outbox, (outbox) => outbox.deliverDue)

describe("reminders", () => {
  it.effect("sleep until the next reminder time, then send it once", () =>
    Effect.gen(function* () {
      const { cursor } = yield* given
      const identity = yield* Identity
      yield* identity.provisionUser({
        subject: Subject.make("pocket-id|guest"),
        displayName: DisplayName.make("Guest")
      })

      const waiting = yield* Effect.forkChild(step(cursor))
      yield* at("2026-10-19T00:29:00Z")
      yield* TestClock.adjust("1 second")
      const early = waiting.pollUnsafe()
      yield* at("2026-10-19T00:30:00Z")
      yield* TestClock.adjust("0 millis")
      yield* Fiber.join(waiting)
      yield* step(cursor)
      const sent = yield* pushes

      assert.isUndefined(early)
      assert.strictEqual(sent, 1)
      assert.strictEqual(DateTime.formatIso(yield* Ref.get(cursor)), "2026-10-19T00:30:00.000Z")
      assert.strictEqual(yield* rowCount("notifications_reminders_sent"), 1)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("changing a reminder wakes the schedule up to look again", () =>
    Effect.gen(function* () {
      const { actor, cursor } = yield* given

      const waiting = yield* Effect.forkChild(step(cursor))
      yield* TestClock.adjust("1 second")
      yield* updatePreferences
        .run({
          reminders: defaultReminders.map((reminder) =>
            reminder.slot === "afternoon" ? { ...reminder, on: true, minute: MinuteOfDay.make(780) } : reminder
          )
        })
        .pipe(asActor(actor))
      yield* pushes
      yield* Fiber.join(waiting)

      assert.strictEqual(DateTime.formatIso(yield* Ref.get(cursor)), DateTime.formatIso(now))
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("a reminder that fails is logged and the schedule moves on", () =>
    Effect.gen(function* () {
      const { cursor } = yield* given
      yield* Ref.set(cursor, DateTime.makeUnsafe("2026-10-19T00:29:00Z"))
      yield* at("2026-10-19T00:31:00Z")
      yield* breakTable("notifications_reminders_sent")

      yield* step(cursor)

      assert.strictEqual(DateTime.formatIso(yield* Ref.get(cursor)), "2026-10-19T00:30:00.000Z")
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("with every reminder off the schedule waits until one is turned on", () =>
    Effect.gen(function* () {
      const { actor, cursor } = yield* given
      yield* updatePreferences
        .run({ reminders: defaultReminders.map((reminder) => ({ ...reminder, on: false })) })
        .pipe(asActor(actor))
      yield* pushes
      yield* step(cursor)

      const waiting = yield* Effect.forkChild(step(cursor))
      yield* TestClock.adjust("3 days")
      const idle = waiting.pollUnsafe()
      yield* updatePreferences.run({ reminders: defaultReminders }).pipe(asActor(actor))
      yield* pushes
      yield* Fiber.join(waiting)

      assert.isUndefined(idle)
    }).pipe(Effect.provide(TestServices))
  )
})
