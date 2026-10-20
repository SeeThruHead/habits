---
id: hab-rxak
status: closed
deps: []
links: []
created: 2026-10-20T04:16:57Z
type: bug
priority: 1
assignee: Shane Keulen
parent: hab-obx9
---
# Days come only from dayOf: no UTC dates in code or SQL

The tracked_since migration used substr(created_at,1,10), the UTC date, so habits made between midnight and the 2 a.m. cutoff (or in the evening, for zones behind UTC) started a day late. Production data fixed through UpdateHabit (steps 10-12, water 10-18, alcohol 10-11). Lint rule house/days-from-clock forbids DateTime.formatIsoDate outside kernel/Day.ts and SQL date functions outside migrations shipped before 2026102000. A handler test pins a habit made at 00:26 Toronto to the evening's day.

