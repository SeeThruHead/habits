---
id: hab-ro0s
status: in_progress
deps: [hab-ntpo, hab-n8hh]
links: [hab-zj1l, hab-oo26]
created: 2026-10-19T13:12:03Z
type: feature
priority: 0
assignee: Shane Keulen
parent: hab-obx9
---
# Progress domain: Rules, Judgement, Score, Streak, Week as pure modules; tracked since; avoid streaks

Supersedes hab-zj1l. domains/progress owns its input types (Rules, count lookup); handlers map catalogue Habit into Rules. Judgement = Untracked | Done(fraction) | Missed | Resting | Clean | Slipped. Score = number | null (null = not tracked), combine/window/weekly skip nulls. Streak: do = done days in a row, avoid = clean days since last slip, both bounded by trackedSince. Week: weekly targets, rest gaps. Catalogue gets trackedSince (additive column, defaults to creation day, LogHabit moves it back when logging earlier, editable via UpdateHabit). Avoid habits streak by default. GetProgress query for MCP. Client pages (Today, Progress, dashboard tiles) consume progress results; derive.ts/series.ts/selectors.ts scoring deleted. Global activeDays / 'since you started' removed. Data fix after deploy: Alcohol trackedSince 2026-10-11, streak on; other habits min(created, earliest entry).

## Acceptance Criteria

TDD: unit + property tests (untracked days never change a score, combine associative, streak never passes trackedSince). E2E: avoid streak shows 'N days clean'; a habit added today is not scored for earlier days. Spans show GetProgress down to sqlite.


## Notes

**2026-10-19T13:55:56Z**

Code done and committed (8710627..079bf57): progress modules, trackedSince end to end, avoid streak default, client on progress results, GetProgress. Left: production data fix after deploy (Alcohol trackedSince 2026-10-11 + streak on; other habits min(created, earliest entry) is already what the migration plus coverDay produce for steps since Oct 12 was logged). Filed hab-l78d for weekly scoring.
