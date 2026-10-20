import { Day, addDays } from "../../kernel/Day.ts"
import { HabitId } from "../../kernel/Ids.ts"
import * as History from "./History.ts"
import type { Rules } from "./Rules.ts"

export const today = Day.make("2026-10-18")

export const daysAgo = (days: number) => addDays(today, -days)

export const habitId = HabitId.make("01900000-0000-7000-8000-a00000000001")

export const daily: Rules = {
  id: habitId,
  kind: "do",
  target: 1,
  perWeek: 7,
  restDays: 0,
  makeUp: true,
  trackedSince: daysAgo(30)
}

export const avoid: Rules = { ...daily, kind: "avoid" }

export const historyOf = (counts: ReadonlyArray<readonly [number, number]>, from = daysAgo(60)) =>
  History.make({
    today,
    from,
    rows: counts.map(([ago, count]) => ({ habitId, day: daysAgo(ago), count }))
  })

export const historyAt = (now: Day, counts: ReadonlyArray<readonly [Day, number]>, id = habitId) =>
  History.make({
    today: now,
    from: addDays(now, -60),
    rows: counts.map(([day, count]) => ({ habitId: id, day, count }))
  })
