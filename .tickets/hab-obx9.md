---
id: hab-obx9
status: in_progress
deps: []
links: []
created: 2026-10-19T13:12:03Z
type: epic
priority: 0
assignee: Shane Keulen
parent: hab-my7h
---
# Architecture: pure concept modules, Effect services, orchestrating handlers

Audit 2026-10-19 (~/tmp/investigations/habit-tracker/architecture-audit.html): rules live in the client spread over ~13 files, server domain files are mostly schemas. Target: the type system models the domain; each concept is a module with its types, smart constructors and pure functions; one service owns and uses it; handlers orchestrate services into user actions. Modules are shared with the client only where the client is the other side of the same concept. Types are owned by their module and do not spread; a module imported by more than one service is a boundary smell.

## Acceptance Criteria

Every change scenario in the audit touches the target number of files. Fan-in check passes. architecture.md matches the code.

