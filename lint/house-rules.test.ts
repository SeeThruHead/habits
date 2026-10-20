import { assert, it } from "@effect/vitest"
import { Effect, Schema } from "effect"

const Report = Schema.fromJsonString(
  Schema.Struct({
    diagnostics: Schema.Array(
      Schema.Struct({
        code: Schema.String,
        filename: Schema.String,
        labels: Schema.Array(Schema.Struct({ span: Schema.Struct({ line: Schema.Int }) }))
      })
    )
  })
)

const expected = [
  "casts.ts house(no-casts) 1",
  "comments.ts house(no-comments) 1",
  "days.ts house(days-from-clock) 3",
  "deterministic.ts house(deterministic) 1",
  "deterministic.ts house(deterministic) 1",
  "deterministic.ts house(deterministic) 1",
  "gen-wrapper.ts house(no-gen-wrapper) 2",
  "let.ts house(no-let) 2",
  "loops.ts house(no-loops) 3",
  "loops.ts house(no-mutation) 3",
  "multiline-logical.ts house(no-multiline-logical) 2",
  "mutation.ts house(no-mutation) 2",
  "mutation.ts house(no-mutation) 3",
  "mutation.ts house(no-mutation) 4",
  "nested-if.ts house(no-nested-if) 3",
  "run.ts house(run-at-entry-only) 2",
  "src/client/pages/today/Markup.ts house(markup-in-components) 3",
  "src/client/pages/today/Markup.ts house(markup-in-components) 4",
  "src/client/pages/today/TodayPage.ts house(boundaries) 1",
  "src/client/pages/today/TodayPage.ts house(boundaries) 3",
  "src/client/pages/today/TodayPage.ts house(boundaries) 4",
  "src/client/pages/today/limits.ts house(shared-logic) 1",
  "src/domains/catalogue/Catalogue.ts house(boundaries) 1",
  "src/domains/catalogue/Catalogue.ts house(boundaries) 2",
  "src/domains/catalogue/migrations.ts house(days-from-clock) 5",
  "src/domains/tracking/Limits.ts house(shared-logic) 1",
  "src/domains/tracking/Streak.ts house(boundaries) 2",
  "src/features/log/handlers.ts house(boundaries) 1"
]

const lintFixtures = Effect.tryPromise(() =>
  new Response(
    Bun.spawn(
      ["./node_modules/.bin/oxlint", "--no-ignore", "-c", "lint/fixtures.oxlintrc.json", "-f", "json", "lint/fixtures"],
      {
        stdout: "pipe",
        stderr: "ignore"
      }
    ).stdout
  ).text()
)

it.effect("each house rule reports exactly the fixture lines it should, and clean code reports nothing", () =>
  Effect.gen(function* () {
    const report = yield* Schema.decodeEffect(Report)(yield* lintFixtures)
    const found = report.diagnostics
      .map((d) => `${d.filename.replace(/^.*lint\/fixtures\//, "")} ${d.code} ${d.labels[0]?.span.line ?? 0}`)
      .toSorted()

    assert.deepStrictEqual(found, expected)
  })
)
