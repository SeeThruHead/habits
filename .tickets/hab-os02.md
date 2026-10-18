---
id: hab-os02
status: closed
deps: []
links: []
created: 2026-10-18T18:49:35Z
type: task
priority: 0
assignee: Shane Keulen
parent: hab-my7h
---

# Framework core: Action, Handler, Transport, Outbox, Auth, Database

One action contract produces the RPC procedure and the MCP tool; Handler.make wraps every handler in a span and one transaction and wakes the outbox after commit; Authenticated RPC middleware and MCP bearer middleware resolve the Actor; outbox with retries and backoff; migrations per domain; identity, catalogue and tracking domains with branded UUIDv7 keys; LogHabit and UndoEntry with tests.

## Notes

**2026-10-18T18:49:35Z**

Done: typecheck clean under TS 7 + Effect language service, 9 tests passing (rollback, outbox commit and delivery, LogHabit, UndoEntry, 2 AM cutoff), server boots and runs migrations.
