import { assert, describe, it } from "@effect/vitest"
import { DateTime } from "effect"
import { Day } from "../../kernel/Day.ts"
import { DeviceId, EntryId, HabitId } from "../../kernel/Ids.ts"
import { DayFull, NotUndoable, NothingToUndo, completedDays } from "./Entry.ts"
import type { Entry } from "./Entry.ts"

const habitId = HabitId.make("01900000-0000-7000-8000-0000000000c1")
const deviceId = DeviceId.make("01900000-0000-7000-8000-0000000000d1")

const entry = (id: string, forDay: string, retracts: string | null = null): Entry => ({
  id: EntryId.make(`01900000-0000-7000-8000-0000000000${id}`),
  habitId,
  kind: retracts === null ? "done" : "retracted",
  forDay: Day.make(forDay),
  occurredAt: DateTime.makeUnsafe("2026-10-18T16:00:00Z"),
  deviceId,
  retracts: retracts === null ? null : EntryId.make(`01900000-0000-7000-8000-0000000000${retracts}`)
})

describe("tracking model", () => {
  it("a day is complete when it has a tap that hasn't been undone", () => {
    const days = completedDays([
      entry("01", "2026-10-16"),
      entry("02", "2026-10-17"),
      entry("03", "2026-10-17", "02"),
      entry("04", "2026-10-18"),
      entry("05", "2026-10-18")
    ])

    assert.deepStrictEqual([...days].toSorted(), ["2026-10-16", "2026-10-18"])
  })

  it("errors explain themselves in plain words", () => {
    assert.include(
      new NotUndoable({ entryId: EntryId.make("01900000-0000-7000-8000-000000000001") }).message,
      "can't be undone"
    )
    assert.strictEqual(
      new DayFull({ habitId, forDay: Day.make("2026-10-18"), limit: 1 }).message,
      "That's already logged for that day"
    )
    assert.include(new DayFull({ habitId, forDay: Day.make("2026-10-18"), limit: 8 }).message, "8 times")
    assert.include(new NothingToUndo({ habitId, forDay: Day.make("2026-10-18") }).message, "nothing logged")
  })
})
