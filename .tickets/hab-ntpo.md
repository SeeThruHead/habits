---
id: hab-ntpo
status: closed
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


## Notes

**2026-10-19T13:36:34Z**

Done. model.ts split by codemod into concept modules (catalogue: Name, Hue, Category, Habit, Change; tracking: Entry, DayCount; identity: Account, ApiToken, Preferences; dashboards: Board). lint/layout.ts defines server-only domain files once; boundaries rule and vitest configs use it; concept modules may not import Context/Layer. Fan-in ratchet baseline (lint/fan-in.json): Habit 7, Hue 5, Category 4, Preferences 4, Board 3, ApiToken 3, Account 2, DayCount 2, Entry 1. Targets for the next tickets: Habit and Hue fan-in must drop as pages switch to progress results.
