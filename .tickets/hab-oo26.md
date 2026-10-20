---
id: hab-oo26
status: closed
deps: []
links: [hab-ro0s]
created: 2026-10-18T18:55:27Z
type: feature
priority: 1
assignee: Shane Keulen
parent: hab-my7h
---
# Tracking: aggregates as a monoid, phone window

Raw entries stay forever on the server (source of truth, a few thousand rows a year). Add a derived per-user, per-habit weekly summary (days done, cleared, streak at week end) as a rebuildable cache. Stats read summaries for closed weeks plus raw entries for the open week. The phone holds the latest summary plus raw entries for the open window (current week, backfill horizon, streak run) and its unsynced entries; older local entries are pruned because the server has them. Sync returns entries after the cursor, plus a fresh summary when the cursor is older than the phone window. A late entry for a past week is handled in its handler: LogHabit/UndoEntry explicitly recompute that week's summary in the same transaction (orchestrated, not a listener). The fold lives in tracking/model.ts and is shared by phone and server.


## Notes

**2026-10-18T18:58:00Z**

Revised design: summaries are a monoid (Effect Reducer, built with Struct.makeReducer) over day buckets, combined in time order into weeks, months, years. Counts sum; streak is a run triple (prefix, suffix, longest, full) combined associatively but not commutatively. Day buckets are evaluated with the rules in force that day. Weekly targets are a week-level fact; a week counts toward the month and year in which it ends. Storage is cache-aside: a rollup table keyed (user, habit, level, period start) filled on first read of a closed period, never written by a scheduler. The open period is always folded from raw entries. A write for a past day deletes the cached buckets that contain that day (day, week, month, year) in the same transaction. Dropping the table at any time is safe; it refills on read. Property tests: combine is associative, empty is identity, folding days directly equals folding weeks of days.

**2026-10-18T18:59:49Z**

Supersedes the cache-aside note: no stored rollups and no invalidation in v1. Aggregates are computed on read, in memory, from raw entries with the same monoid (a year is a few thousand rows). Measure with the span on the query. If it ever needs caching, the cache key includes a fingerprint of its inputs (period, entry count and max entry sequence in that period, rules revision), so a stale bucket is simply a miss and nothing ever deletes or updates cache rows.

**2026-10-20T15:27:12Z**

Superseded: progress is computed on read by the pure domains/progress modules (Plan, Judgement, Score, Streak, Summary); no monoid or phone window was needed.
