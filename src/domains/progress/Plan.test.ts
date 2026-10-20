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

  it.prop(
    "a week holds as many sessions as asked, as far as the rest days allow, all inside the week and spaced by the rest",
    { perWeek: Int(1, 7), restDays: Int(0, 3), week: Int(-60, 60), id: Int(0, 9999) },
    ({ perWeek, restDays, week, id }) => {
      const habit = {
        ...daily,
        id: HabitId.make(`01900000-0000-7000-8000-${String(id).padStart(12, "0")}`),
        perWeek,
        restDays
      }
      const start = addDays(sunday, week * 7)
      const days = Plan.assigned(habit, start)

      assert.strictEqual(days.length, Math.min(perWeek, Math.floor(6 / (restDays + 1)) + 1))
      assert.isTrue(days.every((day) => weekStart(day) === start))
      assert.isTrue(gaps(days).every((gap) => gap > restDays))
    }
  )
})
