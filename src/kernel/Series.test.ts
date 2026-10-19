import { assert, describe, it } from "@effect/vitest"
import { beforeLast, chunk, lastDays } from "./Series.ts"

describe("Series", () => {
  it("takes the last days, the days before them, and splits into weeks, short at the end", () => {
    assert.deepStrictEqual(lastDays([1, 2, 3], 2), [2, 3])
    assert.deepStrictEqual(lastDays([1], 7), [1])
    assert.deepStrictEqual(beforeLast([1, 2, 3], 2), [1])
    assert.deepStrictEqual(beforeLast([1], 7), [])
    assert.deepStrictEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]])
  })
})
