---
id: sla-pg7v
status: in_progress
deps: []
links: []
created: 2026-10-20T22:53:55Z
type: task
priority: 2
assignee: Shane Keulen
parent: sla-8swd
---
# Server keeps categories, habits, taps and dashboards as LiveStore events in one store per user


## Notes

**2026-10-20T22:53:55Z**

Repos keep their interfaces and read the per-user store with the same SQL (no user_id). Events: v1.CategoryCreated/Updated, v1.HabitCreated/Updated(patch)/Archived, v1.EntryRecorded (carries the day's limit, so the materializer refuses an overfull day or a double undo deterministically), v1.BoardCreated/Saved/Removed. The event log is the audit (catalogue_audit no longer written). Handler.make defers commits until its SQL transaction commits, so a failed handler writes no events; SyncEntries flushes per entry so later entries see earlier ones. 121/121 server tests pass; the 5 that asserted on SQL tables now assert through the store.
