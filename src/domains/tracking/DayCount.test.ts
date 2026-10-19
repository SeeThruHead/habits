import { assert, describe, it } from "@effect/vitest"
import { Day } from "../../kernel/Day.ts"
import { HabitId } from "../../kernel/Ids.ts"
import { Count, adjust, countOn } from "./DayCount.ts"

const gym = HabitId.make("01900000-0000-7000-8000-a00000000001")
const water = HabitId.make("01900000-0000-7000-8000-a00000000002")
const today = Day.make("2026-10-18")
const yesterday = Day.make("2026-10-17")
const row = (habitId: HabitId, day: Day, count: number) => ({ habitId, day, count: Count.make(count) })

describe("DayCount", () => {
  it("a tap adds one, an undo takes one away, and a day never goes below zero or touches other rows", () => {
    const rows = [row(gym, yesterday, 1), row(gym, today, 2), row(water, today, 1)]

    assert.deepStrictEqual(adjust(rows, gym, today, -1), [
      row(gym, yesterday, 1),
      row(water, today, 1),
      row(gym, today, 1)
    ])
    assert.deepStrictEqual(adjust(rows, gym, today, -9), [row(gym, yesterday, 1), row(water, today, 1)])
    assert.deepStrictEqual(adjust([], gym, today, 1), [row(gym, today, 1)])
    assert.deepStrictEqual(adjust([], gym, today, -1), [])
    assert.strictEqual(countOn(rows, gym, today), 2)
    assert.strictEqual(countOn(rows, water, yesterday), 0)
  })
})
