# habits

Read `docs/architecture.md` before changing anything. It is the design, and `bun run check` enforces most of it.

- Effect v4. Before writing Effect code read `~/code/reference/effect/LLMS.md` and check the API against the source in `~/code/reference/effect/packages`. Never from memory.
- Run things only through package.json scripts (`bun run typecheck`, `lint`, `format`, `test`, `check`).
- A new user action is: a contract entry in `features/<f>/contract.ts`, a handler in `features/<f>/handlers.ts`, registration in `app/Api.ts`, `app/Tools.ts` and `app/Handlers.ts`, and a test. Nothing else.
- A new table belongs to exactly one domain, is prefixed with its name, and is created by an additive migration in that domain's `migrations.ts`.
- Work is tracked with `tk` in `.tickets/` under the epic `hab-my7h`.

## What the linter enforces

`lint/house-rules.ts` is an oxlint JS plugin; each rule has fixtures in `lint/fixtures/` checked by `lint/house-rules.test.ts`.

| Rule                                                        | What it stops                                                                                                                                                                                      |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `house/boundaries`                                          | a domain importing another domain; `effect/sql` outside `*Repo.ts`, `migrations.ts`, `framework/` and tests; client code importing server code or Bun/SQL packages; handlers importing a transport |
| `house/markup-in-components`                                | `h.*` element calls or StyleX definitions anywhere in `src/client` except `components/`, `theme/` and `stories/`                                                                                   |
| `house/run-at-entry-only`                                   | `Effect.run*` or `runMain` anywhere but `src/app/server.ts` and `tools/` scripts                                                                                                                   |
| `house/no-casts`                                            | `as` and `<T>` casts (`as const` is fine)                                                                                                                                                          |
| `house/deterministic`                                       | `Date`, `Date.now`, `Math.random`, `crypto.randomUUID`                                                                                                                                             |
| `house/no-gen-wrapper`                                      | a function with parameters that only returns `Effect.gen` (use `Effect.fn`)                                                                                                                        |
| `house/no-loops`, `no-let`, `no-mutation`                   | loops, `let`/`var`, in-place array methods, property assignment, `Object.assign` onto existing values, `++`/`--`                                                                                   |
| `house/no-comments`, `no-nested-if`, `no-multiline-logical` | comments, nested `if`, multi-line and/or chains                                                                                                                                                    |

Built-in rules also on: `typescript/no-explicit-any`, `typescript/consistent-type-definitions` (type), `typescript/no-non-null-assertion`, `import/no-cycle`, and the correctness and suspicious categories.

## What reviewers check instead

These need judgment, so they are not lint rules.

- Every value with domain meaning is branded; every key is a branded UUIDv7.
- Every resource is acquired in a scope, by the one module that owns that kind of resource.
- Each function reads at one level of abstraction: handlers orchestrate, services hold domain logic, repositories hold SQL.
- No near-duplicate helpers; a second caller means one shared module.
- Nothing outside the database happens inside a handler's transaction; it goes through the outbox.
- Public RPC and MCP contracts, schemas and stored rows only grow: nothing removed, renamed or given a new meaning.
- Spans: `Effect.fn` names match `Module.method`, and useful attributes are annotated.
