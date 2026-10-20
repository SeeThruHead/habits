---
id: sla-mdcm
status: closed
deps: []
links: []
created: 2026-10-20T22:53:55Z
type: task
priority: 2
assignee: Shane Keulen
parent: sla-8swd
---
# Sync endpoint, event log and server stores fully tested (coverage back to 100%)


## Notes

**2026-10-20T23:49:52Z**

Tests: materializers (pure, on an in-memory LiveStore), SyncBackend against a fake transport (paging, live end = offline, push retry while offline, ServerAhead rebase, BadBatch defect), EventLog (chain rules per store, paging, live pull with heartbeat and store isolation, DB fault = defect), /sync over HTTP with a session (own store only, Unauthenticated), Live helpers (query and decode errors, deferred commits, closed store). Two unreachable fallbacks became one-row tuple decodes. bun run check passes at 100%.
