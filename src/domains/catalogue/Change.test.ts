import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { Change } from "./Change.ts"

const storedOn20261019 = [
  `{"_tag":"CategoryCreated","category":{"id":"01a15268-c3c5-775f-9c0d-dd7126aeffd0","name":"Health","hue":"sky"}}`,
  `{"_tag":"HabitUpdated","habit":{"id":"01a15268-c3e2-7f40-b58b-738d7557f371","categoryId":"01a15268-c3c5-775f-9c0d-dd7126aeffd0","name":"10,000 steps","kind":"do","measure":"check","target":1,"unit":"","perWeek":7,"restDays":0,"slot":"anytime","weight":2,"streak":false,"hue":"sky","archived":false}}`,
  `{"_tag":"HabitArchived","habitId":"01a15268-c3e2-7f40-b58b-738d7557f371"}`
]

const decode = Schema.decodeUnknownSync(Schema.fromJsonString(Change))

describe("Change", () => {
  it("audit rows written by earlier versions still decode", () => {
    assert.deepStrictEqual(
      storedOn20261019.map((row) => decode(row)._tag),
      ["CategoryCreated", "HabitUpdated", "HabitArchived"]
    )
  })
})
