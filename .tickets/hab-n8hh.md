---
id: hab-n8hh
status: closed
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


## Notes

**2026-10-19T13:31:16Z**

Baseline: getting-started, logging, avoiding, editing, progress features on desktop Chromium and iPhone WebKit. The lost-update scenario is tagged @fail and flips when hab-1e37 lands (remove the tag then). Reading the iPhone spans found two production bugs, fixed here: (1) browser spans waiting for the 2s export were dropped when the page went away (reload, iOS suspending the PWA) -> flush on visibilitychange hidden / pagehide with keepalive fetch; (2) work inside untraced requests (/otel uploads ran Authentication.resolveAny + sqlite) started stray root traces -> global middleware runs untraced requests with the tracer off. e2e stack exports server spans every 200ms so a scenario's traces don't leak into the next; now 0 orphan server roots in every scenario.
