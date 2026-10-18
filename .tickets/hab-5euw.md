---
id: hab-5euw
status: open
deps: []
links: []
created: 2026-10-18T18:49:26Z
type: task
priority: 0
assignee: Shane Keulen
parent: hab-my7h
---

# Framework: house-rules oxlint plugin

oxlint jsPlugins with fixtures: domains never import each other; only _Repo.ts and framework import effect/sql; client code never imports server code; no Effect.run_ inside the program; plus base code rules lint can express (no loops, no let, no mutating methods, no comments, no nested if). Judgment calls go in AGENTS.md 'What reviewers check'.
