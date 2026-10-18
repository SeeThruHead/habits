# Architecture

This is the design every change follows. If the code and this document disagree, one of them is wrong; fix it in the same change.

## What the app is

A self-hosted habit tracker for one or two people. One Bun process serves the PWA, the RPC API used by the PWA, and an MCP endpoint used by agents (Claude Code, Codex, Claude Desktop). State lives in one SQLite file on one volume. Login is Pocket ID (OIDC, passkeys). Telemetry goes out over OTLP.

## Decisions taken because the app has one or two users

Each of these is deliberate and would still hold at 100 users.

1. One process, one SQLite file. No Postgres, no broker, no worker container. Backup is one file.
2. Every handler runs inside a database transaction. The Bun SQLite client already serialises every transaction (one connection behind a `Semaphore(1)`, `BEGIN IMMEDIATE`), so there is no app-level lock, no busy retries and no lock contention to reason about. Writes take about a millisecond.
3. Reads and writes use the same path. A query is a transaction too, so every handler is written the same way and always sees a consistent snapshot.
4. No outside I/O inside a transaction. A slow Pocket ID or push service would hold the only writer. Outside calls happen before a handler (resolving who the caller is) or after it (the outbox).
5. Read models are computed, not stored. Progress, streaks, the heatmap and today's plan are pure functions over the entries, run on request. A few years of taps is a few thousand rows. If that ever gets slow, a cache becomes an explicit step a handler calls.
6. Users are separated by `user_id` on every row, enforced in repositories. Per-user databases would be the change at a much larger scale; repositories already take the actor, so it is mechanical.
7. Migrations only add. Columns and tables are never renamed or dropped in the release that stops using them. Every stored entry carries a schema version and decoders accept every version ever written, so an old client, an old row and a newer server always work together (the same contract the *arr apps keep).
8. Effect's `EventLog` module was considered and not used. It is marked unstable and works by running a handler per event on write and on replay, which is the event-driven style this design rejects. Our sync is one RPC over an append-only table.

## Not event-driven

Nothing in the app reacts to events. There is no PubSub, no subscriber, no listener. Every user action is one handler that reads top to bottom and does everything that action does, in order. To change what an action does, edit that one file.

Event sourcing and event-driven architecture are different things. Tracking is event-sourced (what the user did is stored as an append-only log of entries) because offline devices need to merge without conflicts. Those entries are data in a table, never messages.

## Storage model

| Data                                                                  | Storage                                                        | Why                                                                         |
| --------------------------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------- |
| What the user did: done, increment, slip, skip, undo, vacation on/off | append-only `tracking_entries`, client-generated UUIDs         | offline devices merge by union; undo is a new entry pointing at the old one |
| Configuration: categories, habits, groups, rules                      | plain tables plus an audit row written in the same transaction | edited online (mostly through MCP); no offline merging needed               |
| Habit rules over time                                                 | a new row with an effective-from day on every rule change      | last month's score is judged by last month's rules                          |
| Users, sessions, API tokens, push subscriptions, outbox               | plain tables                                                   | ordinary state                                                              |

Logging works offline. Editing configuration needs a connection.

## Layers of the code

```
src/
  kernel/      ids, Day, Actor; imports nothing but effect
  framework/   Action, Handler, Outbox, Database, Transport, Observability; imports kernel
  domains/     bounded contexts: identity, catalogue, tracking (more later)
  features/    user-facing slices: contract.ts (shared), handlers.ts (server), client/ (FoldKit)
  app/         composition roots: Api.ts (shared contract), server.ts, client.ts
```

### Domains (bounded contexts)

A domain owns its tables and its rules. It contains:

- `model.ts`: pure Schema types and pure functions. No Effect services, no I/O. Shared with the client where the client needs the same logic (the tracking fold runs on both).
- `<Name>Repo.ts`: the only file allowed to import `SqlClient` or write SQL. Its errors are its own (`<Name>RepoError`) and never leave the domain.
- `<Name>.ts`: the service (`Context.Service` + `static layer`). It orchestrates `model.ts` and the repo, maps repo errors into its own tagged errors or dies on infrastructure faults, and owns any transaction it needs (nesting becomes a savepoint).
- `migrations.ts`: its own migrations, prefixed with the domain name so ids never collide.

Tables are prefixed with the domain name (`catalogue_habits`, `tracking_entries`), so a cross-domain join stands out in review.

A domain never imports another domain. If a step needs two domains, it belongs in a handler.

### Features and handlers (the orchestration layer)

A feature is a group of things the user can do (log habits, set up habits, see progress). It contains:

- `contract.ts`: `Action.command` and `Action.query` definitions. Name, description, input, success and error Schemas. Shared by the server, the PWA and the MCP tool list. No handler code.
- `handlers.ts`: one handler per contract entry, built with `Handler.make`. A handler is the whole story of that user action: it calls domain services in order and returns. It never touches SQL, HTTP or MCP.
- `client/`: FoldKit Model, Message, update and view for the feature.

`Handler.make` gives every handler the same wrapping:

1. a span named after the action, with the user id on it
2. one transaction around the handler body
3. outbox rows written by the handler commit with everything else
4. after commit, the outbox worker is woken
5. `SqlError` from begin or commit becomes a defect (infrastructure fault, not a domain error)

The caller identity (`Actor`) is in the environment before the handler runs. Handlers never resolve sessions or tokens.

### Transports

RPC and MCP are generated from the same contracts and the same handlers, so the PWA and the agent can never drift apart.

- RPC: `Action.command`/`Action.query` produce an `Rpc` with the `Authenticated` middleware attached. The middleware resolves the session cookie or bearer token to an `Actor` before the handler runs.
- MCP: the same definitions produce MCP tools. The tool adapter resolves the bearer token on the request to an `Actor` before calling the same handler. Tool failures are returned to the agent as typed results.
- Raw HTTP routes exist only for things that are not user actions: OIDC login and callback, the health webhook, `/healthz`, static files.

### Outbox

Anything that talks to the outside world after an action (Web Push today) is written as an outbox row inside the handler's transaction. A worker fiber delivers rows after commit and on a timer, outside any transaction, and records the attempt in its own short transaction. The worker only executes rows a handler explicitly wrote; it never decides what to do.

### Client

One PWA. FoldKit (Elm architecture on Effect v4). Features call RPC procedures from FoldKit Commands with the typed `RpcClient`; `app/Api.ts` is the client's whole view of the server. Logging writes entries to IndexedDB first and syncs them with one RPC.

## Boundaries enforced by lint

These are the only structural rules. Each one exists because the user asked for it or because breaking it breaks the design.

1. `domains/<a>` never imports `domains/<b>`.
2. Only `domains/**/*Repo.ts` and `framework/` import `effect/sql`.
3. `features/**/client/` and `app/client.ts` never import server code (`handlers.ts`, `*Repo.ts`, a domain service, `framework/Handler.ts`, `framework/Database.ts`, Bun modules).
4. Handlers never import transports (`effect/rpc`, `effect/ai`, `effect/http`).

## Code rules (also enforced by lint where possible)

- Effect v4 only, written per `LLMS.md` in the Effect checkout. Services are `Context.Service<Self, { inline shape }>()("habits/<path>/<Name>")` with `static readonly layer`. Methods are `Effect.fn("Name.method")`. Errors are `Schema.TaggedError` and raised with `return yield* new X(...)`.
- Schema at every boundary: RPC, MCP, webhook, env config, IndexedDB, rows read from SQLite.
- `Clock`, `DateTime` and `Crypto` services only. No `Date.now`, `new Date`, `Math.random`, `crypto.randomUUID`.
- No loops, no `let`, no reassignment, no mutating methods (`push`, `splice`, `sort` in place, `Object.assign` onto existing values).
- No comments. Rationale goes in the commit or PR.
- `type`, never `interface`. Plain-noun service names; the qualifier goes on the implementation.
- No nested `if`, no multi-line `&&`/`||` chains. Multi-part conditions go in a named helper made of one-line guard clauses.
- Strictest TypeScript: TS 7, `strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `noPropertyAccessFromIndexSignature`, plus the Effect language service.
- Tests are `@effect/vitest` `it.effect`, run under Bun against a real in-memory SQLite. No hand-written fake repositories. One test per branch.

## Running

| Script                            | What it does                          |
| --------------------------------- | ------------------------------------- |
| `bun run typecheck`               | TS 7 with the Effect language service |
| `bun run lint`                    | oxlint plus the house-rules plugin    |
| `bun run format` / `format:check` | oxfmt                                 |
| `bun run test`                    | vitest under Bun                      |
| `bun run check`                   | all of the above                      |
| `bun run dev`                     | server with watch                     |
