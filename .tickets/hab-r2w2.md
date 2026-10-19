---
id: hab-r2w2
status: closed
deps: []
links: []
created: 2026-10-19T13:49:11Z
type: task
priority: 1
assignee: Shane Keulen
parent: hab-obx9
---
# Moon: separate cached test task for pure domain modules and kernel

Own vitest config (domain) for src/kernel and pure src/domains modules (lint/layout.ts decides which), own moon task with only those inputs, so page or service changes don't rerun it and rule changes don't rerun server/component suites. Also split logic/server/components/e2e into moon tasks with declared inputs (only test exists today).


## Notes

**2026-10-19T13:49:22Z**

Include src/client/lib (pure, shared by pages) in the pure task. Option to weigh: move all pure code into its own workspace package so the task boundary is a folder, not a list in lint/layout.ts.

**2026-10-19T13:57:25Z**

Done: vitest.pure.config.ts + test:pure + moon tasks test-pure/test-logic/test-server/test-components/e2e with declared inputs; pure group kept in step with lint/layout.ts by lint/moonInputs.test.ts. Verified test-pure stays cached when a page changes. A separate workspace package for pure code is still an option if the list in moon.yml becomes a nuisance.
