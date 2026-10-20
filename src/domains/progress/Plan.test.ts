import { assert, describe, it } from "@effect/vitest"
import { Arbitrary, Schema } from "effect"
import { addDays, daysBetween, weekStart } from "../../kernel/Day.ts"
import type { Day } from "../../kernel/Day.ts"
import { HabitId } from "../../kernel/Ids.ts"
import { daily, today } from "./fixtures.testing.ts"
import * as Plan from "./Plan.ts"

const Int = (minimum: number, maximum: number) =>
  Arbitrary.schema(Schema.Int.check(Schema.isBetween({ minimum, maximum })))

const sunday = weekStart(today)

const gaps = (days: ReadonlyArray<Day>) => days.slice(1).map((day, index) => daysBetween(days[index] ?? day, day))

describe("Plan", () => {
  it("a daily habit is on every day of the week", () => {
    assert.deepStrictEqual(
      Plan.assigned(daily, sunday),
      Array.from({ length: 7 }, (_, offset) => addDays(sunday, offset))
    )
  })

  it("the same habit gets the same days for the same week, every time it is asked", () => {
    const weekly = { ...daily, perWeek: 2, restDays: 1 }

    assert.deepStrictEqual(Plan.assigned(weekly, sunday), Plan.assigned(weekly, sunday))
  })

  it("a once-a-week habit doesn't land on the same weekday every week", () => {
    const weekly = { ...daily, perWeek: 1 }
    const weekdays = new Set(
      Array.from({ length: 12 }, (_, week) => {
        const start = addDays(sunday, week * 7)

        return daysBetween(start, Plan.assigned(weekly, start)[0] ?? start)
      })
    )

    assert.isAbove(weekdays.size, 2)
  })

  it("two habits with the same rules usually land on different days", () => {
    const habits = Array.from({ length: 8 }, (_, index) => ({
      ...daily,
      id: HabitId.make(`01900000-0000-7000-8000-a0000000010${index}`),
      perWeek: 1
    }))

    assert.isAbove(new Set(habits.map((habit) => Plan.assigned(habit, sunday)[0])).size, 2)
  })

  it("a habit is never asked for before the day it was tracked from", () => {
    const wednesday = addDays(sunday, 3)
    const fresh = { ...daily, perWeek: 3, restDays: 0, trackedSince: wednesday }

    assert.isTrue(Plan.assigned(fresh, sunday).every((day) => day >= wednesday))
    assert.strictEqual(Plan.assigned(fresh, sunday).length, 3)
    assert.deepStrictEqual(Plan.assigned(fresh, addDays(sunday, -7)), [])
    assert.deepStrictEqual(Plan.assigned({ ...daily, trackedSince: addDays(sunday, 6) }, sunday), [addDays(sunday, 6)])
  })

  it.prop(
    "week after week, every session is inside its week, after tracking began, as many as asked where they fit, and spaced by the rest days even across weeks",
    { perWeek: Int(1, 7), restDays: Int(0, 3), since: Int(0, 6), id: Int(0, 9999) },
    ({ perWeek, restDays, since, id }) => {
      const habit = {
        ...daily,
        id: HabitId.make(`01900000-0000-7000-8000-${String(id).padStart(12, "0")}`),
        perWeek,
        restDays,
        trackedSince: addDays(sunday, since)
      }
      const starts = Array.from({ length: 10 }, (_, week) => addDays(sunday, week * 7))
      const plan = Plan.weeks(habit, addDays(sunday, 70))
      const all = starts.flatMap((start) => plan.get(start) ?? [])

      assert.isTrue(gaps(all).every((gap) => gap > restDays))
      assert.isTrue(all.every((day) => day >= habit.trackedSince))
      assert.isTrue(starts.every((start) => (plan.get(start) ?? []).every((day) => weekStart(day) === start)))
      assert.isTrue(
        starts.every((start, index) => {
          const days = plan.get(start) ?? []
          const before = index === 0 ? [] : (plan.get(starts[index - 1] ?? start) ?? [])
          const open = Math.max(
            index === 0 ? since : 0,
            before.length === 0 ? 0 : daysBetween(start, before[before.length - 1] ?? start) + restDays + 1
          )

          return days.length === Math.min(perWeek, Math.floor((6 - open) / (restDays + 1)) + 1)
        })
      )
    }
  )
})
