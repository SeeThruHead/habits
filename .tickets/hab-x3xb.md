---
id: hab-x3xb
status: closed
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


## Notes

**2026-10-19T13:22:56Z**

Harness done: tools/e2e-stack.ts boots the real App plus an in-process OTLP collector on free ports (Effect entry script); e2e/global-setup.ts spawns it and writes test-results/e2e-stack.json; fixtures give each scenario a user and a traces reader; each scenario's trace trees land in its output dir as traces.txt. Projects: desktop Chromium, iPhone 15 WebKit. Lint: house/no-mutation now ignores Playwright locator fill (fixture added); no-empty-pattern off for e2e/support/fixtures.ts only. Reading spans found every browser command emitting two root traces (FoldKit already exports its command span; our root:true wrapper made a detached twin): removed the wrapper. Still noisy: WaitForHold (UI timer) is its own empty root trace per press; signed-out LoadAll shows 4 FAILED RPC spans (expected Unauthenticated) - fold into hab-4s5s/hab-3osm.
