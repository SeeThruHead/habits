import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { asActor, atNow, givenCategory, givenHabit, signedIn, TestServices } from "../../../test/support.ts"
import { Day } from "../../kernel/Day.ts"
import { logHabit } from "../log/handlers.ts"
import { updateHabit } from "../habits/handlers.ts"
import { getProgress } from "./handlers.ts"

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
})
