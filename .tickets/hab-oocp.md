---
id: hab-oocp
status: in_progress
deps: [hab-ad1j, hab-oo26]
links: []
created: 2026-10-18T18:49:26Z
type: feature
priority: 1
assignee: Shane Keulen
parent: hab-my7h
---

# Offline entries and sync RPC

Entries written to IndexedDB first (Schema-checked), one Sync RPC appends unsent entries and returns everything after a cursor; same fold runs on client and server.
