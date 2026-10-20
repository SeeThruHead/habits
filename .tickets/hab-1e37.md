---
id: hab-1e37
status: closed
deps: [hab-ro0s]
links: []
created: 2026-10-19T13:12:03Z
type: feature
priority: 0
assignee: Shane Keulen
parent: hab-obx9
---
# Catalogue: Habit as DoHabit | AvoidHabit, one definition, HabitPatch; editor sends only touched fields

Habit module: union type, smart constructors, limits exported once, defaults, Patch derived from the schema and applyPatch. Repo builds row codec and insert/update from one row schema (fields listed once). Stored rows and RPC/MCP payloads stay additive (avoid rows keep unused columns; old payloads decode). Editor model = live habit + HabitPatch of touched fields; view shows patch over live habit; Save sends the patch. Fixes the lost weight bug seen in trace SaveHabit 08:54:42.


## Notes

**2026-10-19T13:53:51Z**

Seen in the UpdateHabit trace: Catalogue.requireHabit runs twice (handler, then Catalogue.updateHabit), loading the same row twice. With HabitPatch the handler shouldn't need to load it at all; the service applies the patch.

**2026-10-20T14:57:37Z**

Done as a patch: HabitPatch and HabitOptions derive from HabitConfig, changes(before, after) in the Habit module, the editor sends only touched fields, the service applies the patch with one load. The DoHabit | AvoidHabit union was not done; nothing needed it.
