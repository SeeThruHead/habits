import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { offendingLines } from "./attribution.ts"

const git = (args: ReadonlyArray<string>) =>
  Effect.tryPromise(() => new Response(Bun.spawn(["git", ...args], { stdout: "pipe", stderr: "ignore" }).stdout).text())

const guardFiles = new Set(["tools/attribution.ts", "tools/attribution.test.ts"])

const trackedText = Effect.gen(function* () {
  const files = (yield* git(["ls-files"]))
    .split("\n")
    .filter((file) => file.length > 0)
    .filter((file) => !guardFiles.has(file))

  return yield* Effect.forEach(files, (file) => Effect.tryPromise(() => Bun.file(file).text()), { concurrency: 16 })
})

describe("AI attribution guard", () => {
  it("flags attribution trailers and footers", () => {
    const message = [
      "Add habit groups",
      "",
      "Co-Authored-By: Claude <noreply@anthropic.com>",
      "Generated with Claude Code"
    ].join("\n")

    assert.deepStrictEqual(offendingLines(message), message.split("\n").slice(2))
  })

  it("leaves ordinary messages alone", () => {
    assert.deepStrictEqual(
      offendingLines("Co-authored-by: Shane Keulen <shane.keulen@gmail.com>\nGenerated migrations"),
      []
    )
  })

  it.effect("no tracked file carries attribution", () =>
    Effect.gen(function* () {
      const texts = yield* trackedText

      assert.deepStrictEqual(texts.flatMap(offendingLines), [])
    })
  )

  it.effect("no commit message in history carries attribution", () =>
    Effect.gen(function* () {
      const history = yield* git(["log", "--format=%B"])

      assert.deepStrictEqual(offendingLines(history), [])
    })
  )
})
