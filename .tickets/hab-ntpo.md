---
id: hab-ntpo
status: open
deps: []
links: []
created: 2026-10-19T13:12:03Z
type: task
priority: 1
assignee: Shane Keulen
parent: hab-obx9
---
# Architecture rules: concept modules, lint boundary rewrite, fan-in check

Rename model.ts files into concept modules (Habit.ts, Category.ts, Entry.ts, Preferences.ts, Board.ts ...). Lint: server-only = service named after its domain, *Repo.ts, migrations.ts, Passwords/Secrets; every other domain file must be pure (no Context, Layer, effect/sql imports). Fan-in test: each domain module imported by at most one service (its client counterpart and tests excluded). Vitest configs follow the renames.

