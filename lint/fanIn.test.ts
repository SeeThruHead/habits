import { readFileSync } from "node:fs"
import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { consumerOf, fanIn, verdicts } from "./fanIn.ts"

const Baseline = Schema.fromJsonString(Schema.Record(Schema.String, Schema.Int))

const sources = [...new Bun.Glob("**/*.ts").scanSync("src")].map((path) => ({
  path,
  text: readFileSync(`src/${path}`, "utf8")
}))

describe("fan-in", () => {
  it("counts each feature, page and client area that imports a concept module once", () => {
    const found = fanIn([
      { path: "features/log/handlers.ts", text: `import { Habit } from "../../domains/catalogue/Habit.ts"` },
      { path: "features/log/contract.ts", text: `import type { Habit } from "../../domains/catalogue/Habit.ts"` },
      { path: "client/pages/today/TodayPage.ts", text: `import { Habit } from "../../../domains/catalogue/Habit.ts"` },
      { path: "client/pages/today/Row.test.ts", text: `import { Habit } from "../../../domains/catalogue/Habit.ts"` },
      { path: "domains/catalogue/Catalogue.ts", text: `import { Habit } from "./Habit.ts"` }
    ])

    assert.deepStrictEqual(found, { "domains/catalogue/Habit.ts": ["client/pages/today", "features/log"] })
    assert.strictEqual(consumerOf("client/lib/derive.ts"), "client/lib")
    assert.strictEqual(consumerOf("kernel/Day.ts"), undefined)
  })

  it("a module may not gain consumers, and one that loses some must lock the gain in", () => {
    const found = { "domains/a/A.ts": ["app", "features/x", "features/y"], "domains/b/B.ts": ["app"] }

    assert.deepStrictEqual(verdicts(found, { "domains/a/A.ts": 3, "domains/b/B.ts": 1 }), [])
    assert.lengthOf(verdicts(found, { "domains/a/A.ts": 2, "domains/b/B.ts": 1 }), 1)
    assert.lengthOf(verdicts(found, { "domains/a/A.ts": 4, "domains/b/B.ts": 1 }), 1)
    assert.lengthOf(verdicts({ "domains/c/C.ts": ["app", "features/x", "features/y"] }, {}), 1)
  })

  it("no concept module in the codebase is used more widely than its baseline", () => {
    const baseline = Schema.decodeUnknownSync(Baseline)(readFileSync("lint/fan-in.json", "utf8"))

    assert.deepStrictEqual(verdicts(fanIn(sources), baseline), [])
  })
})
