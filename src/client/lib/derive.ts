import { DateTime } from "effect"
import type { Habit } from "../../domains/catalogue/Habit.ts"
import { addDays, weekStart } from "../../kernel/Day.ts"
import type { Day } from "../../kernel/Day.ts"

const midnight = (day: Day) => DateTime.makeUnsafe(`${day}T00:00:00Z`)

const formatted = (options: Intl.DateTimeFormatOptions) => (day: Day) =>
  DateTime.formatUtc(midnight(day), { locale: "en-US", ...options })

export const shortDate = formatted({ month: "short", day: "numeric" })

export const longDate = formatted({ month: "long", day: "numeric" })

export const weekdayOf = formatted({ weekday: "long" })

export const weekLabels = (today: Day, weeks: number): ReadonlyArray<string> =>
  Array.from({ length: weeks }, (_, index) => shortDate(addDays(weekStart(today), (index - weeks + 1) * 7)))

export const activeDoHabits = (habits: ReadonlyArray<Habit>) =>
  habits.filter((habit) => !habit.archived && habit.kind === "do")
