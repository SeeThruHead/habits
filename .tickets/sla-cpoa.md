---
id: sla-cpoa
status: closed
deps: []
links: []
created: 2026-10-20T22:53:55Z
type: task
priority: 2
assignee: Shane Keulen
parent: sla-8swd
---
# Existing SQL rows become events on first start, so prod data carries over


## Notes

**2026-10-20T23:54:11Z**

Dry run on a read-only copy of prod (1 user, 10 habits, 63 taps, 2 boards): 78 events; day counts, habits (with archive flags) and boards read back from the store match the old tables exactly. Found on the way: the events migration was keyed 2026102001, older than prod's latest applied migration (2026102011), and the migrator only applies newer ids, so it would never have run in prod. Renamed to 2026102020.
