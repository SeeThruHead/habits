---
id: hab-cy71
status: in_progress
deps: []
links: []
created: 2026-10-20T14:58:53Z
type: task
priority: 1
assignee: Shane Keulen
parent: hab-my7h
---
# Architecture review: startup wiring and where rules live


## Notes

**2026-10-20T14:58:53Z**

Wiring: the outbox wake queue was the only shared live state in Services and is now built once for routes and worker (test/server.test.ts). Oidc keeps attempts in a Ref but only OidcRoutes uses it. Rules: Summary.slips held every habit's daily counts (renamed dailyCounts); the 28-day score window was written in the progress handler and the client selectors (Score.recentDays). Client lib/progress.ts is a thin adapter over the pure progress modules, which is the intended client counterpart.
