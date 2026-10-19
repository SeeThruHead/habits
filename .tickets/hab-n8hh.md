---
id: hab-n8hh
status: open
deps: [hab-x3xb]
links: []
created: 2026-10-19T13:12:03Z
type: task
priority: 0
assignee: Shane Keulen
parent: hab-obx9
---
# E2E baseline features for today's behaviour

Gherkin for what exists, written before refactoring so it guards behaviour: sign up; create category and habit; tap and hold-to-undo on Today; avoid habit slip; edit a habit; progress shows a score; dashboard renders. Includes the lost-update bug as a failing scenario (edit streak while weight changed elsewhere keeps the new weight) marked pending until hab-patch lands. Each scenario asserts one trace from browser root span to sqlite.

