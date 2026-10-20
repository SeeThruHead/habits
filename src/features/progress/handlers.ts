import { Effect } from "effect"
import { Catalogue } from "../../domains/catalogue/Catalogue.ts"
import { Identity } from "../../domains/identity/Identity.ts"
import { isDueBy } from "../../domains/identity/ReminderTimes.ts"
import { Notifications } from "../../domains/notifications/Notifications.ts"
import * as History from "../../domains/progress/History.ts"
import type { Rules } from "../../domains/progress/Rules.ts"
import * as Score from "../../domains/progress/Score.ts"
import * as Summary from "../../domains/progress/Summary.ts"
import { Tracking } from "../../domains/tracking/Tracking.ts"
import * as Handler from "../../framework/Handler.ts"
import { Outbox } from "../../framework/Outbox.ts"
import { Actor } from "../../kernel/Actor.ts"
import { addDays, earliest } from "../../kernel/Day.ts"
import { GetProgress, SendReminder } from "./contract.ts"
import type { HabitProgress } from "./contract.ts"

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
      score: Score.window(summary.values, Score.recentDays)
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
      addDays(today, -(Score.recentDays - 1)),
      habits.map((habit) => habit.trackedSince)
    )
    const rows = yield* tracking.dayCounts(actor.userId, { from, to: today })

    return habits.map(report(History.make({ today, from, rows })))
  })
)

const notSent = { sent: false, devices: 0, habits: [] }

export const sendReminder = Handler.make(
  SendReminder,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const catalogue = yield* Catalogue
    const identity = yield* Identity
    const tracking = yield* Tracking
    const notifications = yield* Notifications
    const outbox = yield* Outbox

    const day = input.forDay ?? (yield* identity.today(actor.userId))
    const first = yield* notifications.markReminderSent(actor.userId, input.slot, day)
    if (input.onlyOnce === true && !first) return notSent

    const habits = yield* catalogue.listHabits(actor.userId, { includeArchived: false })
    const from = earliest(
      addDays(day, -(Score.recentDays - 1)),
      habits.map((habit) => habit.trackedSince)
    )
    const rows = yield* tracking.dayCounts(actor.userId, { from, to: day })
    const history = History.make({ today: day, from, rows })
    const left = habits.filter((habit) => {
      const summary = Summary.of(habit, history)

      return isDueBy(habit.slot, input.slot) && Summary.isDue(summary) && !Summary.isDoneToday(summary)
    })
    if (left.length === 0) return notSent
    const devices = yield* notifications.devices(actor.userId)
    const notice = Notifications.notice("Still to do today", left.map((habit) => habit.name).join(", "))

    yield* Effect.forEach(devices, (device) => outbox.enqueue(Notifications.push, { deviceId: device.id, notice }), {
      discard: true
    })

    return { sent: devices.length > 0, devices: devices.length, habits: left.map((habit) => habit.name) }
  })
)
