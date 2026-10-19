import { readFileSync } from "node:fs"
import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { isPureDomainModule } from "./layout.ts"

const Moon = Schema.Struct({ fileGroups: Schema.Struct({ pure: Schema.Array(Schema.String) }) })

const pureGroup = Schema.decodeUnknownSync(Moon)(Bun.YAML.parse(readFileSync("moon.yml", "utf8"))).fileGroups.pure

const included = pureGroup.filter((pattern) => !pattern.startsWith("!")).map((pattern) => new Bun.Glob(pattern))

const excluded = pureGroup.filter((pattern) => pattern.startsWith("!")).map((pattern) => new Bun.Glob(pattern.slice(1)))

const inGroup = (path: string): boolean =>
  included.some((glob) => glob.match(path)) && !excluded.some((glob) => glob.match(path))

describe("moon inputs", () => {
  it("the cached pure test task watches exactly the files lint/layout.ts calls pure", () => {
    const domainFiles = [...new Bun.Glob("src/domains/*/*.ts").scanSync(".")]
      .filter((path) => !path.endsWith(".test.ts") && !path.endsWith(".testing.ts"))
      .toSorted()

    assert.deepStrictEqual(
      domainFiles.filter(inGroup),
      domainFiles.filter((path) => isPureDomainModule(path.replace(/^src\//, "")))
    )
  })
})
