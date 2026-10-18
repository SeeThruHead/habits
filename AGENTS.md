# habits

Read `docs/architecture.md` before changing anything. It is the design, and `bun run check` enforces most of it.

- Effect v4. Before writing Effect code read `~/code/reference/effect/LLMS.md` and check the API against the source in `~/code/reference/effect/packages`. Never from memory.
- Run things only through package.json scripts (`bun run typecheck`, `lint`, `format`, `test`, `check`).
- A new user action is: a contract entry in `features/<f>/contract.ts`, a handler in `features/<f>/handlers.ts`, registration in `app/Api.ts`, `app/Tools.ts` and `app/Handlers.ts`, and a test. Nothing else.
- A new table belongs to exactly one domain, is prefixed with its name, and is created by an additive migration in that domain's `migrations.ts`.
