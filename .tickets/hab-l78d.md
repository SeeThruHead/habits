---
id: hab-l78d
status: closed
deps: []
links: []
created: 2026-10-19T13:55:56Z
type: task
priority: 1
assignee: Shane Keulen
parent: hab-obx9
---
# Decide: score weekly-target habits per week, not per day

Today a perWeek < 7 habit is scored day by day (count/target), so 1x a week can never pass 1/7 and drags its category down. The spec says a week is cleared when the target is met and weekly habits streak in weeks. Proposal: Score.ofDay for weekly habits = the week's progress (done/perWeek, capped at 1) on every tracked day of that week; streak counts cleared weeks. Needs Shane's call before changing; ties into hab-ss88 (plan).


## Notes

**2026-10-20T04:01:01Z**

Answered by hab-ss88: weekly habits are scored on the days they are asked for (off days have no score), so 1x/week can reach 100%.
