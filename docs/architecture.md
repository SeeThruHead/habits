# Architecture

This is the design every change follows. If the code and this document disagree, one of them is wrong; fix it in the same change. Work is tracked in `tk` under the epic `hab-my7h`.

## What the app is

A self-hosted habit tracker for one or two people. One Bun process serves the PWA, the RPC API used by the PWA, and an MCP endpoint used by agents (Claude Code, Codex, Claude Desktop). State lives in one SQLite file on one volume. Login is Pocket ID (OIDC, passkeys). Telemetry goes out over OTLP.

## Decisions taken because the app has one or two users

Each of these is deliberate and would still hold at 100 users.

1. One process, one SQLite file. No Postgres, no broker, no worker container. Backup is one file.
2. Every handler runs inside a database transaction. The Bun SQLite client already serialises every transaction (one connection behind a `Semaphore(1)`, `BEGIN IMMEDIATE`), so there is no app-level lock, no busy retries and no lock contention to reason about. Writes take about a millisecond.
3. Reads and writes use the same path. A query is a transaction too, so every handler is written the same way and always sees a consistent snapshot.
4. No outside I/O inside a transaction. A slow Pocket ID or push service would hold the only writer. Outside calls happen before a handler (resolving who the caller is) or after it (the outbox).
5. No stored derived state. Progress, streaks, the heatmap, weekly and yearly aggregates and today's plan are computed on every read from the raw entries. A year of taps is a few thousand rows, so folding it per request is trivial, and there is nothing to invalidate. If a span ever shows a read is slow, the fallback is a cache keyed by a fingerprint of its inputs (period, entry count and highest entry sequence in that period, rules revision), so a stale bucket is a miss and nothing ever deletes or updates cache rows. It gets built only when a measurement calls for it.
6. Users are separated by `user_id` on every row, enforced in repositories. Per-user databases would be the change at a much larger scale; repositories already take the actor, so it is mechanical.
7. Migrations only add. Columns and tables are never renamed or dropped in the release that stops using them. Every stored entry carries a schema version and decoders accept every version ever written, so an old client, an old row and a newer server always work together (the same contract the *arr apps keep).
8. Effect's `EventLog` module was considered and not used. It is marked unstable and works by running a handler per event on write and on replay, which is the event-driven style this design rejects. Our sync is one RPC over an append-only table.
9. The raw entry log is never compacted on the server. It is the source of truth for history and for late entries from devices that were offline. Compaction happens only in what a phone keeps locally (see Offline).

## Not event-driven

Nothing in the app reacts to events. There is no PubSub, no subscriber, no listener. Every user action is one handler that reads top to bottom and does everything that action does, in order. To change what an action does, edit that one file.

Event sourcing and event-driven architecture are different things. Tracking is event-sourced (what the user did is stored as an append-only log of entries) because offline devices need to merge without conflicts. Those entries are data in a table, never messages.

## Storage model

| Data                                                                  | Storage                                                        | Why                                                                         |
| --------------------------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------- |
| What the user did: done, increment, slip, skip, undo, vacation on/off | append-only `tracking_entries`, client-generated UUIDv7 ids    | offline devices merge by union; undo is a new entry pointing at the old one |
| Configuration: categories, habits, groups, rules                      | plain tables plus an audit row written in the same transaction | edited online (mostly through MCP); no offline merging needed               |
| Habit rules over time                                                 | a new row with an effective-from day on every rule change      | last month's score is judged by last month's rules                          |
| Users, sessions, API tokens, push subscriptions, outbox               | plain tables                                                   | ordinary state                                                              |

Logging works offline. Editing configuration needs a connection.

## Aggregates

Turning entries into state is two steps.

1. Entries for one habit and one day fold into a day aggregate. This is a plain fold, not a monoid: an undo cancels one specific earlier entry and double taps collapse, so a day is computed from that day's raw entries, judged by the rules in force that day.
2. Day aggregates combine as a monoid (an Effect `Reducer`, built with `Struct.makeReducer`): `combine` plus an empty value. Days fold into weeks, weeks into months, months into years, all with the same operation.

Counts (done, slips, skips, targets met and due) are associative and commutative. Streaks are associative but not commutative: each aggregate carries the run of done days at its start, the run at its end, its longest run, and whether every day was done, and combining two adjacent periods joins the left run end to the right run start. Periods always combine in time order.

Weeks do not nest inside months. Weekly-target facts are counted once per week, in the month and year in which that week ends; day-level counts nest normally.

Property tests: `combine` is associative, the empty value is an identity, and folding days straight into a year equals folding them through weeks and months.

## Offline

The phone runs the same pure fold as the server (it lives in `domains/tracking/model.ts`). It keeps only a window: raw entries for the current week plus as far back as backfill or a running streak reaches, and its own unsynced entries. Older local entries are pruned because the server has them. Sync is one RPC: the phone sends its unsynced entries and its cursor; the server appends them (ignoring ids it already has) and returns every entry after the cursor, plus whatever older entries the phone's window needs.

## Layers of the code

```
src/
  kernel/      branded ids, Day, Actor, newId; imports nothing but effect
  framework/   Action, Handler, Transport, Authentication, Outbox, Database, Observability
  domains/     bounded contexts: identity, catalogue, tracking (more later)
  features/    user-facing slices on the server: contract.ts (shared with the client), handlers.ts
  app/         Api.ts (RpcGroup, shared with the client), Tools.ts (MCP toolkit), Handlers.ts,
               Routes.ts (Services, Routes, App), migrations.ts, server.ts (entry point)
  client/      the PWA (FoldKit): theme/, lib/, components/, pages/, app/, sample/, stories/
lint/          house-rules oxlint plugin and its fixtures
tools/         small entry-point scripts (the attribution guard)
```

### Domains (bounded contexts)

A domain owns its tables and its rules. It contains:

- `model.ts`: pure Schema types, branded values, public errors and pure functions. No Effect services, no I/O. Shared with the client where the client needs the same logic.
- `<Name>Repo.ts`: the only file allowed to import `SqlClient` or write SQL. Its error (`<Name>RepoError`, `cause: Schema.Defect()`) is attached as an `Effect.fn` combinator and never leaves the domain.
- `<Name>.ts`: the service (`Context.Service` with `layerNoDeps` and `layer`). It orchestrates `model.ts` and the repo, maps repo errors into its own tagged errors or dies on infrastructure faults.
- `migrations.ts`: its own migrations, keyed `YYYYMMDDNN_<domain>_<name>` so ids are ordered and never collide across domains.

Tables are prefixed with the domain name (`catalogue_habits`, `tracking_entries`), so a cross-domain join stands out in review. A domain never imports another domain; if a step needs two domains, it belongs in a handler.

### Features and handlers (the orchestration layer)

A feature is a group of things the user can do (log habits, set up habits, see progress). It contains:

- `contract.ts`: `Action.command` and `Action.query` definitions. Name, description, input fields (at least one), success and error Schemas. Shared by the server, the PWA and the MCP tool list. No handler code.
- `handlers.ts`: one handler per contract entry, built with `Handler.make`. A handler is the whole story of that user action: it calls domain services in order and returns. It never touches SQL, HTTP or MCP.
- `client/`: FoldKit Model, Message, update and view for the feature.

`Handler.make` gives every handler the same wrapping:

1. a span named after the action, with the user id and action kind on it
2. one transaction around the handler body
3. outbox rows written by the handler commit with everything else
4. after a command commits, the outbox worker is woken
5. `SqlError` from begin or commit becomes a defect (infrastructure fault, not a domain error)

The caller identity (`Actor`) is in the environment before the handler runs. Handlers never resolve sessions or tokens.

### Transports

RPC and MCP are generated from the same contracts and the same handlers, so the PWA and an agent can never drift apart.

- RPC: each action produces an `Rpc` with the `Authenticated` middleware attached. The middleware resolves a bearer token or the `habits_session` cookie to an `Actor`, or fails with `Unauthenticated`.
- MCP: each action produces a tool (queries are marked read-only and idempotent). An HTTP middleware on `/mcp` resolves the bearer token to an `Actor` or answers 401 before MCP runs; the tool adapter (`Transport.tool`) passes that actor to the same handler. Tool failures are returned to the agent as typed results.
- Raw HTTP routes exist only for things that are not user actions: OIDC login and callback, the health webhook, `/healthz`, static files.

### Outbox

Anything that talks to the outside world after an action (Web Push) is written as an outbox row inside the handler's transaction. The worker (`Outbox.worker`, started by `App` in `app/Routes.ts` on the same services the routes use, never in unit tests) delivers rows after commit and every 30 seconds, outside any transaction, and records each attempt with exponential backoff, giving up after 8 attempts. It only executes rows a handler explicitly wrote; it never decides what to do. Tests call `deliverDue` directly.

### Notifications

Web Push, with no third-party service in between. The server makes one P-256 VAPID key pair on first start and keeps it in `notifications_vapid`. A browser asks `GetPushKey` for the public half, subscribes through its own push service (Apple, Google, Mozilla), and hands the subscription to `EnablePush`, which stores it in `notifications_devices`. Sending a notification is an outbox row per device; the deliverer encrypts the payload (RFC 8291, `aes128gcm`), signs a VAPID token (RFC 8292) and posts it to the device's endpoint. A 404 or 410 means the browser dropped the subscription, so the device row goes; anything else that is not a 2xx is retried. `public/sw.js` is the service worker: it shows each push and opens the app when one is tapped, and does nothing else (no caching). On an iPhone this only works from the Home Screen app, and only after a tap on "Turn on" in Settings, because iOS asks for permission then.

### Client

One PWA. FoldKit (Elm architecture on Effect v4), styled with StyleX. Features call RPC procedures from FoldKit Commands with the typed `RpcClient`; `app/Api.ts` is the client's whole view of the server. Logging writes entries to IndexedDB first and syncs them with one RPC.

`src/client/` is organised by page:

- `theme/`: StyleX tokens (a colour group and a shape group), the seven palettes in light and dark, and the three styles (Soft, Crisp, Calm). Any palette works with any style.
- `components/`: the only place HTML and styles live. Every component is a capitalised function with the same interface, `Name(h, props)`, and small components compose (`Item` holds `Dot`, `Label`, `Value`) instead of one component growing props. Grouped into layout, controls, data, habits, settings and dashboard.
- `pages/<page>/`: one folder per page (today, progress, habits, settings, dashboard) holding its Model, Message, update and a view that only composes components. A feature used inside one page lives in a folder under it (`pages/habits/editor/`, `pages/dashboard/tiles/`); lift it out only when a second page needs it.
- `app/`: the phone shell (tab bar) and the desktop shell (sidebar), which compose pages. The phone is for doing; the desktop is the control panel, with configurable dashboards made of tiles.
- `lib/`: pure helpers shared by pages (series maths, ranges).

The `house/markup-in-components` lint rule fails any `h.*` element call or StyleX definition outside `components/`, `theme/` and `stories/`.

## Observability

Traces are the record of what happened. There are no per-request logs.

- One trace per user action, from the browser to SQLite. Every FoldKit Command starts a root span named after the Command (`Tap`, `SaveHabit`), and the RPC client carries that trace to the server, where each `Effect.fn` adds a span down to each `sqlite` query.
- The action span is the wide event. `Handler.make` names it after the action and, when the action ends, adds who ran it (`user.id`), what they sent (`input.*`, flattened), how it ended (`outcome`: `ok`, `rejected`, `failed` or `interrupted`) and, for a refusal, the error's tag and fields (`error.tag`, `error.*`). Search it in Tempo, for example `{ span.action = "LogHabit" && span.outcome = "rejected" }`. Effect itself marks failed spans as errors and records the exception.
- Handlers, services and repositories never annotate spans or write logs. Everything worth searching for is already in the action's input or its error, so the boundary records it in one place.
- The browser posts its spans to `/otel/v1/traces` on the same origin. The server forwards them to the collector for signed-in sessions only, and drops them when no collector is configured.
- HTTP spans exist only for `/rpc`, `/mcp` and `/auth/`. Health checks, static files and trace uploads are not traced. Effect's per-request HTTP logger is off.
- With `OTEL_EXPORTER_OTLP_ENDPOINT` set, logs go only to OTLP; they cover things that are not requests (startup, background failures, crashes). Without it, the app logs to the console and exports nothing.
- The outbox poller is not traced while idle; each delivery is its own trace.

## Types

- Every value with domain meaning is branded: ids, names, colours, time zones, secrets, hashes, days, the day cutoff hour.
- Every primary and foreign key is a branded UUIDv7 generated through the `Crypto` service (`kernel/NewId.ts`). Entry and device ids come from the client so writes are idempotent.
- Schema checks every input we don't control: RPC and MCP payloads, the health webhook, env config, IndexedDB, rows read back from SQLite.
- No `any`, no casts.

## Enforcement

`AGENTS.md` lists what the house-rules lint plugin enforces and what reviewers check instead. The structural rules are: domains never import each other; only repos, migrations, `framework/` and tests import `effect/sql`; client code never imports server code; handlers never import a transport; `Effect.run*` only in `src/app/server.ts` and `tools/`.

The base code rules (no loops, no `let`, no mutation, no comments, no nested `if`, no multi-line and/or chains, `type` not `interface`) are lint errors too. Effect code follows `LLMS.md` in the Effect checkout. Time and randomness only come from `Clock`, `DateTime` and `Crypto`.

Tests are `@effect/vitest` `it.effect`, run under Bun against a real in-memory SQLite, with `TestClock` and a seeded `TestCrypto`. No hand-written fake repositories.

## Running

| Script                            | What it does                          |
| --------------------------------- | ------------------------------------- |
| `bun run typecheck`               | TS 7 with the Effect language service |
| `bun run lint`                    | oxlint plus the house-rules plugin    |
| `bun run format` / `format:check` | oxfmt                                 |
| `bun run test`                    | vitest under Bun                      |
| `bun run check`                   | all of the above                      |
| `bun run dev`                     | server with watch, data in `./.data`  |

lefthook runs format check, lint and typecheck before each commit, the attribution guard on each commit message, and the tests before each push.
