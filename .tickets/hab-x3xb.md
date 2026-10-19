---
id: hab-x3xb
status: in_progress
deps: []
links: [hab-4bsm]
created: 2026-10-19T13:12:03Z
type: task
priority: 0
assignee: Shane Keulen
parent: hab-obx9
---
# E2E harness: playwright-bdd against a real server, Chromium and WebKit, spans captured per scenario

Supersedes the setup part of hab-4bsm. Boot the real server on a free port with its own temp DATA_DIR and password login (no OIDC). Playwright projects: desktop Chromium, iPhone WebKit. A local OTLP collector (in the test process) receives server and browser spans; each scenario can assert on its trace and the spans are written to test-results for reading. bun scripts: test:e2e, browsers:install (chromium+webkit). Moon task.

## Acceptance Criteria

bun run test:e2e boots, runs features, tears down; a failing scenario leaves its spans as a readable tree.

