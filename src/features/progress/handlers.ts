import { Effect } from "effect"
import { Catalogue } from "../../domains/catalogue/Catalogue.ts"
import { Identity } from "../../domains/identity/Identity.ts"
import * as History from "../../domains/progress/History.ts"
import type { Rules } from "../../domains/progress/Rules.ts"
import * as Score from "../../domains/progress/Score.ts"
import * as Summary from "../../domains/progress/Summary.ts"
import { Tracking } from "../../domains/tracking/Tracking.ts"
import * as Handler from "../../framework/Handler.ts"
import { Actor } from "../../kernel/Actor.ts"
import { addDays, earliest } from "../../kernel/Day.ts"
import { GetProgress } from "./contract.ts"
import type { HabitProgress } from "./contract.ts"

const scoredDays = 28

type Reported = Rules & { readonly name: string }

const report =
  (history: History.History) =>
  (habit: Reported): HabitProgress => {
    const summary = Summary.of(habit, history)

    return {
      habitId: habit.id,
      name: habit.name,
      kind: habit.kind,
      trackedSince: habit.trackedSince,
      today: summary.today._tag,
      streak: summary.streak,
      doneThisWeek: summary.doneThisWeek,
      perWeek: habit.perWeek,
      score: Score.window(summary.values, scoredDays)
    }
  }

export const getProgress = Handler.make(
  GetProgress,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const catalogue = yield* Catalogue
    const identity = yield* Identity
    const tracking = yield* Tracking

    const all = yield* catalogue.listHabits(actor.userId, { includeArchived: false })
    const habits = all.filter((habit) => input.habitId === undefined || habit.id === input.habitId)
    const today = yield* identity.today(actor.userId)
    const from = earliest(
      addDays(today, -(scoredDays - 1)),
      habits.map((habit) => habit.trackedSince)
    )
    const rows = yield* tracking.dayCounts(actor.userId, { from, to: today })

    return habits.map(report(History.make({ today, from, rows })))
  })
)
