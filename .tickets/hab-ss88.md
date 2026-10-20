---
id: hab-ss88
status: in_progress
deps: [hab-ro0s, hab-3osm]
links: [hab-by2e]
created: 2026-10-19T13:12:04Z
type: feature
priority: 1
assignee: Shane Keulen
parent: hab-obx9
---
# Progress: Plan module (scheduler); Today shows suggested plus 'Also available'; MCP TodayPlan

Implements hab-by2e inside domains/progress. Peloton 1x/week appears only on the day it is picked but counts any day.


## Notes

**2026-10-20T04:00:54Z**

Shane 2026-10-19: weekly habits must show on Today only on their picked days (random, spaced by restDays), never before. Missed day: if makeUp (new per-habit option, default on) it can be made up later the same week, else it is a fail. Logging off-schedule from the habit page is allowed and counts. Built: Plan.assigned (seeded by habit id + week, all spreads with gap restDays+1, count clipped to what fits); Judgement walks the week as a ledger (Off, MakeUp{for}, MadeUp, Extra, early completions cover the next session). Score: Off/MadeUp/Extra/MakeUp are null, so a 1x/week habit reaches 100%. Resting is gone (rest is in the schedule); Standing keeps the literal since contracts only grow. Today hides Off rows; editor gets an 'Allow make-ups' toggle and 'Log it today'. No 'Also available' list: Shane wants unscheduled ones off Today. Open: cross-week rest spacing is not enforced (Sat then Sun can happen).

**2026-10-20T04:08:07Z**

Shane: days must never land before tracking began, and rest spacing holds across weeks. Plan.weeks now chains from weekStart(trackedSince); judgeDays computes the chain once per range.
