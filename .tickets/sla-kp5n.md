---
id: sla-kp5n
status: closed
deps: []
links: []
created: 2026-10-21T01:45:30Z
type: task
priority: 2
assignee: Shane Keulen
parent: sla-8swd
---
# Staging: CI builds the staging branch into its own image and habits-staging stack


## Notes

**2026-10-21T02:18:16Z**

First staging CI run failed: 4 server tests timed out at 5s on the runner. Cause: every in-process server store pulled live with the 5s heartbeat, so tests that move the clock by hours generated thousands of pages (2-3s each locally, over 5s in CI). The heartbeat only exists for HTTP, so it moved to the /sync route; those tests now take 200-400ms.

**2026-10-21T02:23:38Z**

Live at https://habits-staging.sthloc.vip (homelab 7fe53cc, image e2add5d). Data: copy of prod taken 2026-10-21 01:45 UTC; import made 80 events. Pocket ID Habits client now also allows the staging callback (DB edit, backup at /home/sth/docker-apps/pocketid-backups/pocket-id-before-habits-staging.db). Pushes to the staging branch redeploy it.
