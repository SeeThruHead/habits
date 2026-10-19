---
id: hab-4s5s
status: open
deps: [hab-1e37]
links: []
created: 2026-10-19T13:12:03Z
type: feature
priority: 0
assignee: Shane Keulen
parent: hab-obx9
---
# Live sync: server change signal after every committed command, client refetches; delete per-record merges

Handler.make signals the actor's change after commit (same place the outbox is woken). Clients hold a streaming subscription and refetch on signal. app/update.ts loses upsert/filter/replace merges; only the optimistic tap stays. Must work through Traefik and iOS PWA (reconnect on resume).

## Acceptance Criteria

E2E: a change made over MCP appears in an open browser, including inside an open habit editor for untouched fields, without reload. Span for the subscription and the refetch visible.

