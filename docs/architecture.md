# Architecture

How the app is built, in the order you'd need it. If the code and this document disagree, one of them is wrong; fix it in the same change. Work is tracked in `tk` under the epic `hab-my7h`.

## What the app is

A self-hosted habit tracker for one or two people. One Bun process serves three things: the PWA, the RPC API the PWA calls, and an MCP endpoint that agents (Claude Code, Codex, Claude Desktop) call. All state lives in one SQLite file. Login is Pocket ID. Traces go out over OTLP.

## Decisions that follow from one or two users

1. One process, one SQLite file. No Postgres, no broker, no worker container. Backup is one file.
2. Every action runs inside one database transaction. The SQLite client already serialises transactions (one connection, `BEGIN IMMEDIATE`), so there are no app-level locks and no busy retries. A write takes about a millisecond.
3. Reads go through the same path as writes, so every action is written the same way and sees a consistent snapshot.
4. Nothing slow happens inside a transaction. A transaction holds the only writer, so a call to Pocket ID or Apple's push service inside one would freeze every other tap. Outside calls happen before an action (working out who is calling) or after it commits (the outbox).
5. Nothing derived is stored. Scores, streaks, today's plan and heatmaps are worked out on every read from the raw taps. A year of taps is a few thousand rows, so this is cheap, and there is no cache to invalidate. If a trace ever shows a read is slow, the fix is a cache keyed by a fingerprint of its inputs; it gets built only when a measurement calls for it.
6. Every row carries its `user_id`, and repositories filter on it.
7. Migrations only add. A column or table is never renamed or dropped, and public RPC and MCP contracts only grow, so an old phone, an old row and a newer server always work together.
8. Nothing is event-driven. There is no PubSub, no subscriber, no listener. Each user action is one handler that reads top to bottom and does everything that action does, in order. To change what an action does, edit that one handler.

## How a tap travels

Tapping "Peloton" on the phone (see Offline for what happens with no connection):

1. The Today page turns the press into a message; the app shell updates the count on screen at once and starts the `Tap` command.
2. `Tap` queues the tap on the phone and sends the queue with the `SyncEntries` RPC. Its trace starts in the browser.
3. On the server, the RPC middleware turns the session cookie into an `Actor` (who is calling).
4. `Handler.make` opens a transaction and `SyncEntries` applies each queued tap the way the `LogHabit` action does: load the habit (catalogue), work out today in the user's time zone with the 2 a.m. cutoff (identity), record the tap if the day isn't full (tracking), move the habit's tracked-since back if the tap is for an earlier day (catalogue).
5. The transaction commits. If the handler wrote outbox rows, the outbox worker is woken.

The MCP tool `LogHabit` runs the same code for one tap, so an agent and the phone can never behave differently.

## The layers of the code

```
src/
  kernel/      branded ids, Day, Actor, newId; imports nothing but effect
  framework/   Action, Handler, Transport, Authentication, Outbox, Database, Observability, Oidc
  domains/     identity, catalogue, tracking, progress, dashboards, notifications
  features/    one folder per group of user actions: contract.ts and handlers.ts
  app/         Api.ts, Tools.ts, Handlers.ts, Routes.ts, migrations.ts, server.ts
  client/      the PWA
lint/          the house-rules lint plugin, the duplicate finder, the fan-in check
tools/         small entry-point scripts
```

### Domains

A domain owns some tables and the rules about them. Inside a domain there are two kinds of file.

- **Concept modules** (`Habit.ts`, `Plan.ts`, `Log.ts`, `Push.ts` ...) hold Schema types, branded values, errors and pure functions. No services, no I/O. The client imports them too, so a rule written here is the same rule on the phone and on the server. Each type lives in the module that owns the idea, and there are no grab-bag `model.ts` files.
- **Server-only files**: the service named after the domain (`Catalogue.ts`), its repository (`CatalogueRepo.ts`, the only file that writes SQL), its `migrations.ts`, and a few named extras (`identity/Passwords`, `identity/Secrets`, `notifications/WebPush`). `lint/layout.ts` is the one list of which files are server-only.

The service is a `Context.Service` with `layerNoDeps` and `layer`. It uses its concept modules and its repository, and turns repository errors into its own errors or into defects.

Tables are prefixed with their domain (`catalogue_habits`, `tracking_entries`), and migrations are keyed `YYYYMMDDNN_<domain>_<name>`. A domain never imports another domain; a step that needs two belongs in a handler.

What each domain owns:

| Domain        | Owns                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------- |
| identity      | users, preferences (time zone, day cutoff, appearance, reminders), passwords, sessions, agent tokens    |
| catalogue     | categories and habits, with an audit row for every change                                               |
| tracking      | the append-only log of taps (`done`, and `retracted` pointing at the tap it undoes); what may be logged |
| progress      | no tables: which days a habit is asked for, how each day is judged, scores, streaks, weekly counts      |
| dashboards    | the desktop dashboards and their tiles                                                                  |
| notifications | push devices, the server's push key, encrypting and sending Web Push                                    |

### Features and handlers

A feature is a group of things the user can do. `contract.ts` defines each action once with `Action.command` or `Action.query`: name, description, input, success and error schemas. From that one definition come the RPC procedure, the MCP tool and the types the client uses. `handlers.ts` has one handler per action, built with `Handler.make`, which gives every handler the same wrapping:

1. a span named after the action, with who ran it, what they sent and how it ended
2. one transaction around the body
3. outbox rows the handler writes commit with everything else
4. after a command commits, the outbox worker is woken

A handler is the orchestrator: it calls domain services in order and returns. It never touches SQL, HTTP or MCP. The caller (`Actor`) is already in the environment when it runs.

`app/Api.ts` lists every action for RPC and `app/Tools.ts` the ones agents get over MCP; `app/Actions.test.ts` fails if a contract's action is missing from either, apart from the few only a browser can use (agent tokens and push subscriptions).

### Starting up

`App` in `app/Routes.ts` builds the services once and hands the same instance to the HTTP routes and to the outbox worker. This matters because the outbox's wake-up signal lives in the services: a worker built from a second copy would sleep through every wake-up. `HttpRouter.serve` builds the routes it is given with its own private layer cache, so the services are provided outside it, never inside. `test/server.test.ts` boots the whole app and fails if a command's push is not attempted right after it commits.

## Outbox and notifications

Anything that leaves the building after an action, today only Web Push, is written as an outbox row inside the handler's transaction. That way it happens only if the action commits, and nothing slow runs while the writer is held. After the commit the handler wakes the worker, which sends the rows straight away. A failed send is retried with exponential backoff, up to 8 attempts. The worker only carries out rows a handler wrote; it never decides what to send.

Web Push needs no third-party service. On first start the server makes a P-256 key pair and keeps it in `notifications_vapid`. A browser asks `GetPushKey` for the public half, subscribes through its own push service (Apple, Google, Mozilla) and hands the subscription to `EnablePush`, which stores it in `notifications_devices`. Sending encrypts the payload (RFC 8291, `aes128gcm`), signs a VAPID token (RFC 8292) and posts to the device's endpoint. A 404 or 410 means the browser dropped the subscription, so the device row goes. `public/sw.js` is the service worker: it shows each push and opens the app when one is tapped, and does nothing else. On an iPhone this only works from the Home Screen app, after a tap on "Turn on" in Settings.

The outbox worker has no fixed poll: it sleeps until a handler wakes it or the earliest retry is due.

Reminders (`app/Reminders.ts`) are one fiber that sleeps until the next reminder. Each time it wakes it reads every user's reminder times, time zone and day cutoff (`Identity.schedules`), works out the next reminder (`identity/ReminderTimes.ts`, pure), and sleeps until then or until it is woken. Saving reminder times, the time zone or the day's end writes an `identity.reminders-changed` outbox row, and delivering that row wakes the fiber, so a change that is rolled back wakes nothing. At a reminder's time the fiber runs the `SendReminder` action as that user with `onlyOnce`: it records the reminder in `notifications_reminders_sent` (user, time of day, day) and, the first time only, sends one notification per device naming the habits still to do by then (habits for that time of day or earlier, and any-time habits). On boot the fiber starts an hour back, so a reminder missed while the server was down goes out late if it is less than an hour late, and the record stops a restart from sending one twice. Agents can call `SendReminder` too.

## The client

One PWA in FoldKit (the Elm architecture on Effect), styled with StyleX. Commands call the server through the typed RPC client; `app/Api.ts` is the client's whole view of the server.

- `theme/`: tokens, the seven palettes in light and dark, and the three styles.
- `components/`: the only place HTML and styles live. Every component is `Name(h, props)`.
- `pages/<page>/`: Model, Message and update for the page; `props.ts`, which builds the page's props from the loaded data (`propsFrom`), used by the app and by the Storybook stories alike; and a view that only composes components. A feature used by one page lives under it (`pages/habits/editor/`, `pages/dashboard/tiles/`). Dashboard tiles are one table in `tiles/registry.ts`: label, picker choices and how to draw each kind.
- `app/`: the phone shell and the desktop shell. `app/pages.ts` is the one list the tabs and the sidebar come from. Messages and updates stay explicit per page, because each page has its own message types.
- `api/`: the RPC client, and the two browser services `BrowserPush` (permission, subscription) and `AppVersion` (reload when a newer front end is out).
- `lib/`: client helpers over the pure domain modules (progress for a habit, the calendar, the wording for times of day).

An iPhone Home Screen app resumes instead of reloading, so on every resume the app checks whether the server has a newer build and reloads if so, and reloads its data.

## Offline

Tracking is event-sourced: every tap is a `done` entry and every undo a `retracted` entry pointing at a tap, each with an id the phone makes, and nothing is ever updated. That is what lets a phone log with no connection and merge later.

1. A tap writes an entry to the phone's queue in `localStorage` (`client/api/LocalLog.ts`) and the count on screen changes at once. `localStorage` is used rather than IndexedDB because its writes finish before the next line runs, so a tap can't be lost to an immediate reload.
2. The `Tap` command then sends the whole queue with `SyncEntries`. The server applies each entry once (an id it already has is ignored), reports any it refuses (a full day, nothing to undo), and returns the counts. The phone drops the sent entries and shows the server's counts plus anything still queued (`app/pending.ts`).
3. If the server can't be reached the entries stay queued and a note says the phone is offline. Coming back online, reopening the app and every load send the queue first.
4. Every successful load saves the loaded data on the phone. With no connection the app opens from that copy, with the queue applied, and says it is offline.
5. The service worker (`public/sw.js`) keeps a copy of the app itself: the page is fetched from the network first and from the copy only when offline, and the content-hashed files under `/assets/` are served from the copy, with old ones pruned. RPC, MCP and trace uploads never go through the cache.

## Observability

Traces are the record of what happened; there are no per-request logs.

- One trace per user action, from the browser to SQLite. Every Command starts a root span named after it (`Tap`, `SaveHabit`), the RPC client carries the trace to the server, and each `Effect.fn` adds a span down to each `sqlite` query.
- The action span is the wide event: `Handler.make` adds who ran it (`user.id`), what they sent (`input.*`), how it ended (`outcome`) and, for a refusal, the error. Search it in Tempo, for example `{ span.action = "LogHabit" && span.outcome = "rejected" }`.
- Handlers, services and repositories never annotate spans or log.
- The browser posts its spans to `/otel/v1/traces`; the server forwards them for signed-in sessions only.
- HTTP spans exist only for `/rpc`, `/mcp` and `/auth/`.

## Types

- Every value with domain meaning is branded: ids, names, colours, time zones, secrets, days, the cutoff hour, push keys.
- Every key is a branded UUIDv7 made through the `Crypto` service. Tap ids come from the client, so a retried tap is not counted twice.
- Schema checks everything we don't control: RPC and MCP payloads, env config, rows read back from SQLite, what a browser says about its push subscription.
- A Day only ever comes from `dayOf` with the user's time zone and cutoff; lint forbids UTC dates.

## Enforcement and tests

`AGENTS.md` lists what lint enforces and what reviewers check. In short: domains don't import each other; only repositories and migrations write SQL; client code never imports server code; concept modules hold no services; logic repeated between client and server code is a warning (`house/shared-logic`); a concept module may not gain consumers (`lint/fan-in.json`); plus the code style rules (no loops, no `let`, no mutation, no comments).

Tests are `@effect/vitest` against a real in-memory SQLite with `TestClock` and a seeded `TestCrypto`, split into pure, logic, server and component suites, all at 100% coverage, plus Playwright scenarios on desktop Chrome and an iPhone that check the trace of each flow down to the database.

## Not built

- Habit rules that change over time with an effective-from day. A habit has its current settings and an audit trail.
- Apple Health import.
