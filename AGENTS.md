# habits

Read `docs/architecture.md` before changing anything. It is the design, and `bun run check` enforces most of it.

- Effect v4. Before writing Effect code read `~/code/reference/effect/LLMS.md` and check the API against the source in `~/code/reference/effect/packages`. Never from memory.
- Run things only through package.json scripts (`bun run typecheck`, `lint`, `format`, `test`, `test:e2e`, `check`) or the moon tasks that wrap them. Tests are split so caching is fine grained: `test:pure` (kernel, pure domain modules, `client/lib`), `test:logic` (page and app updates, lint rules, tools), `test:server`, `test:components`, `test:e2e`; `moon run habits:<task>` reruns only what the change touched. The moon `pure` file group must match `lint/layout.ts`, checked by `lint/moonInputs.test.ts`.
- A new user action is: a contract entry in `features/<f>/contract.ts`, a handler in `features/<f>/handlers.ts`, registration in `app/Api.ts`, `app/Tools.ts` and `app/Handlers.ts`, and a test. Nothing else. `app/Actions.test.ts` fails if an action is missing from RPC, or from MCP without being listed as browser-only.
- A new table belongs to exactly one domain, is prefixed with its name, and is created by an additive migration in that domain's `migrations.ts`.
- Work is tracked with `tk` in `.tickets/` under the epic `hab-my7h`.

## How work is done

- One ticket at a time. Start it with `tk start`, add notes with `tk add-note` as you learn things, and update or split tickets when the plan changes.
- Commit at least once per ticket, and more often when a ticket has separable steps. Put the ticket id first in the subject (`hab-x3xb: e2e harness ...`). Small, focused commits keep the history usable for change-coupling analysis (which files change together, which areas are hot), so never batch several tickets into one commit.
- Test first. Write the failing unit, property or e2e test, then the code. A refactor starts with e2e scenarios that pin down today's behaviour.
- Read the spans. When wiring a flow, run it (e2e or dev server with a collector) and read its trace from the browser root span down to `sqlite` before calling it done. A missing or misnamed span is a bug.

## What the linter enforces

`lint/house-rules.ts` is an oxlint JS plugin; each rule has fixtures in `lint/fixtures/` checked by `lint/house-rules.test.ts`.

| Rule                                                        | What it stops                                                                                                                                                                                                                                       |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `house/boundaries`                                          | a domain importing another domain; `effect/sql` outside `*Repo.ts`, `migrations.ts`, `framework/` and tests; client code importing server code or Bun/SQL packages; handlers importing a transport; a concept module importing `Context` or `Layer` |
| `house/markup-in-components`                                | `h.*` element calls or StyleX definitions anywhere in `src/client` except `components/`, `theme/` and `stories/`                                                                                                                                    |
| `house/run-at-entry-only`                                   | `Effect.run*` or `runMain` anywhere but `src/app/server.ts` and `tools/` scripts                                                                                                                                                                    |
| `house/no-casts`                                            | `as` and `<T>` casts (`as const` is fine)                                                                                                                                                                                                           |
| `house/deterministic`                                       | `Date`, `Date.now`, `Math.random`, `crypto.randomUUID`                                                                                                                                                                                              |
| `house/days-from-clock`                                     | `DateTime.formatIsoDate` outside `kernel/Day.ts`, and SQL date functions (`substr`, `date`, `strftime`, ...) outside migrations shipped before the rule; a Day comes only from `dayOf` with the user's time zone and 2 a.m. cutoff                  |
| `house/shared-logic` (warning)                              | the same logic, even with names changed, written both in client code and in server code or a pure module (40-token windows; `lint/duplicates.ts`); move it into one pure domain module both import                                                  |
| `house/no-gen-wrapper`                                      | a function with parameters that only returns `Effect.gen` (use `Effect.fn`)                                                                                                                                                                         |
| `house/no-loops`, `no-let`, `no-mutation`                   | loops, `let`/`var`, in-place array methods, property assignment, `Object.assign` onto existing values, `++`/`--`                                                                                                                                    |
| `house/no-comments`, `no-nested-if`, `no-multiline-logical` | comments, nested `if`, multi-line and/or chains                                                                                                                                                                                                     |

`lint/layout.ts` is the one place that says which domain files are server-only (the service named after its domain, `*Repo.ts`, `migrations.ts`, identity's `Passwords` and `Secrets`); every other file in a domain is a pure concept module that the client may share. The vitest configs read the same list.

`lint/fanIn.test.ts` counts the consumers (features, client pages, client areas) of each concept module against `lint/fan-in.json`. A module may not gain consumers; when one loses some, lower its number in the file. A new module may have at most two (one feature and its client counterpart).

Built-in rules also on: `typescript/no-explicit-any`, `typescript/consistent-type-definitions` (type), `typescript/no-non-null-assertion`, `import/no-cycle`, and the correctness and suspicious categories.

## What reviewers check instead

These need judgment, so they are not lint rules.

- Every value with domain meaning is branded; every key is a branded UUIDv7.
- Every resource is acquired in a scope, by the one module that owns that kind of resource.
- Each function reads at one level of abstraction: handlers orchestrate, services execute the domain, pure modules hold the rules, repositories hold SQL.
- A rule written in `client/` or inside a service instead of the pure module that owns the concept is a defect.
- No near-duplicate helpers; a second caller means one shared module.
- Nothing outside the database happens inside a handler's transaction; it goes through the outbox.
- Public RPC and MCP contracts, schemas and stored rows only grow: nothing removed, renamed or given a new meaning.
- Spans: `Effect.fn` names match `Module.method`. Business code does not annotate spans or log; the action span gets its attributes at the boundary.
