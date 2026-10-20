import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { asActor, atNow, browserAt, givenCategory, givenHabit, signedIn, TestServices } from "../../../test/support.ts"
import { Day } from "../../kernel/Day.ts"
import { logHabit } from "../log/handlers.ts"
import { updateHabit } from "../habits/handlers.ts"
import { getProgress, sendReminder } from "./handlers.ts"
import { enablePush } from "../notifications/handlers.ts"
import { Outbox } from "../../framework/Outbox.ts"

describe("progress handlers", () => {
  it.effect("report how each habit is going: today, its streak, this week and the last four weeks", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const health = yield* givenCategory(actor.userId, "Health")
      const vitamins = yield* givenHabit(actor.userId, health, "Vitamins")
      const alcohol = yield* givenHabit(actor.userId, health, "Alcohol", { kind: "avoid" })
      yield* updateHabit.run({ habitId: alcohol.id, trackedSince: Day.make("2026-10-10") }).pipe(run)
      yield* logHabit.run({ habitId: vitamins.id }).pipe(run)

      const report = yield* getProgress.run({}).pipe(run)
      const one = yield* getProgress.run({ habitId: alcohol.id }).pipe(run)

      assert.deepStrictEqual(
        report.map((habit) => [String(habit.name), habit.today, habit.streak, habit.doneThisWeek, habit.score]),
        [
          ["Vitamins", "Done", 1, 1, 100],
          ["Alcohol", "Clean", 9, 0, 100]
        ]
      )
      assert.deepStrictEqual(
        one.map((habit) => habit.name),
        ["Alcohol"]
      )
    }).pipe(Effect.provide(TestServices))
  )

  it.effect(
    "a reminder names what is still to do by that time of day, once a day, and only when something is left",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const actor = yield* signedIn
        const run = asActor(actor)
        const outbox = yield* Outbox
        const health = yield* givenCategory(actor.userId, "Health")
        yield* givenHabit(actor.userId, health, "Vitamins", { slot: "morning" })
        yield* givenHabit(actor.userId, health, "Water")
        yield* givenHabit(actor.userId, health, "Read", { slot: "evening" })
        const stretch = yield* givenHabit(actor.userId, health, "Stretch", { slot: "morning" })
        yield* givenHabit(actor.userId, health, "Candy", { kind: "avoid" })
        yield* logHabit.run({ habitId: stretch.id }).pipe(run)

        const before = yield* sendReminder.run({ slot: "morning" }).pipe(run)
        yield* enablePush.run(yield* browserAt("https://web.push.apple.com/phone")).pipe(run)
        const morning = yield* sendReminder.run({ slot: "afternoon", onlyOnce: true }).pipe(run)
        const again = yield* sendReminder.run({ slot: "afternoon", onlyOnce: true }).pipe(run)
        const evening = yield* sendReminder.run({ slot: "evening", forDay: Day.make("2026-10-18") }).pipe(run)
        const pushed = yield* outbox.deliverDue

        assert.deepStrictEqual(before, { sent: false, devices: 0, habits: ["Vitamins", "Water"] })
        assert.deepStrictEqual(morning, { sent: true, devices: 1, habits: ["Vitamins", "Water"] })
        assert.deepStrictEqual(again, { sent: false, devices: 0, habits: [] })
        assert.deepStrictEqual(evening.habits, ["Vitamins", "Water", "Read"])
        assert.strictEqual(pushed, 2)
      }).pipe(Effect.provide(TestServices))
  )

  it.effect("with everything done there is nothing to remind about", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const health = yield* givenCategory(actor.userId, "Health")
      const vitamins = yield* givenHabit(actor.userId, health, "Vitamins")
      yield* logHabit.run({ habitId: vitamins.id }).pipe(run)

      assert.deepStrictEqual(yield* sendReminder.run({ slot: "evening" }).pipe(run), {
        sent: false,
        devices: 0,
        habits: []
      })
    }).pipe(Effect.provide(TestServices))
  )
})
