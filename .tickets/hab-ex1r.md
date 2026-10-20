---
id: hab-ex1r
status: closed
deps: [hab-ntpo]
links: []
created: 2026-10-19T13:12:03Z
type: task
priority: 1
assignee: Shane Keulen
parent: hab-obx9
---
# Tracking: Log module (canLog, canUndo, daily limit, backfill) shared by Tracking service and optimistic tap

Pure functions used by Tracking.recordDone/retract and by the client's optimistic tap, so the rules exist once. Decision: drop the 'streak limits backfill to one day' promise from editor text and MCP description (Shane backfills freely).

