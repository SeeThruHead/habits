import { Effect } from "effect"
import { Catalogue } from "../../domains/catalogue/Catalogue.ts"
import { dailyLimit } from "../../domains/catalogue/Habit.ts"
import { Identity } from "../../domains/identity/Identity.ts"
import { Tracking } from "../../domains/tracking/Tracking.ts"
import * as Handler from "../../framework/Handler.ts"
import { Actor } from "../../kernel/Actor.ts"
import { addDays, earliest } from "../../kernel/Day.ts"
import { GetCounts, LogHabit, UndoEntry, UndoLast } from "./contract.ts"
import { stampOf } from "./stamp.ts"

export const historyDays = 26 * 7

export const logHabit = Handler.make(
  LogHabit,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const catalogue = yield* Catalogue
    const identity = yield* Identity
    const tracking = yield* Tracking

    const habit = yield* catalogue.requireHabit(actor.userId, input.habitId)
    const today = yield* identity.today(actor.userId)
    const stamp = yield* stampOf(input)

    const forDay = input.forDay ?? today

    const entry = yield* tracking.recordDone(actor.userId, {
      ...stamp,
      habitId: habit.id,
      forDay,
      today,
      limit: dailyLimit(habit)
    })
    yield* catalogue.coverDay(actor.userId, habit, forDay)

    return entry
  })
)

export const undoEntry = Handler.make(
  UndoEntry,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const tracking = yield* Tracking
    const stamp = yield* stampOf(input)

    return yield* tracking.retract(actor.userId, { ...stamp, retracts: input.retracts })
  })
)

export const undoLast = Handler.make(
  UndoLast,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const catalogue = yield* Catalogue
    const identity = yield* Identity
    const tracking = yield* Tracking

    const habit = yield* catalogue.requireHabit(actor.userId, input.habitId)
    const today = yield* identity.today(actor.userId)
    const stamp = yield* stampOf(input)

    return yield* tracking.undoLast(actor.userId, { ...stamp, habitId: habit.id, forDay: input.forDay ?? today })
  })
)

export const getCounts = Handler.make(
  GetCounts,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const catalogue = yield* Catalogue
    const identity = yield* Identity
    const tracking = yield* Tracking

    const today = yield* identity.today(actor.userId)
    const habits = yield* catalogue.listHabits(actor.userId, { includeArchived: false })
    const to = input.to ?? today
    const from =
      input.from ??
      earliest(
        addDays(to, -historyDays),
        habits.map((habit) => habit.trackedSince)
      )
    const counts = yield* tracking.dayCounts(actor.userId, { from, to })

    return { today, from, to, counts }
  })
)
