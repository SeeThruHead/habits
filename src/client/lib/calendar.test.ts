import { assert, describe, it } from "@effect/vitest"
import { Day } from "../../kernel/Day.ts"
import { calendar } from "./calendar.ts"
import { slotLabels } from "./wording.ts"

describe("calendar and wording", () => {
  it("the calendar has 26 weekly labels ending this week, and knows how far into the week today is", () => {
    const labels = calendar(Day.make("2026-10-20"))

    assert.lengthOf(labels.weekLabels, 26)
    assert.strictEqual(labels.weekLabels.at(-1), "Oct 18")
    assert.strictEqual(labels.elapsedInWeek, 3)
  })

  it("times of day read the same everywhere", () => {
    assert.deepStrictEqual(Object.values(slotLabels), ["Morning", "Afternoon", "Evening", "Any time"])
  })
})
