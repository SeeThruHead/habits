---
id: hab-0jc9
status: in_progress
deps: [hab-vqk5, hab-xkin]
links: []
created: 2026-10-18T18:49:26Z
type: feature
priority: 2
assignee: Shane Keulen
parent: hab-my7h
---

# Notifications: Web Push reminders

VAPID keys in /data, push subscriptions, a scheduled SendDueReminders action that queues outbox rows; exact-time and time-of-day batched reminders.

## Notes

**2026-10-20T14:49:21Z**

Design agreed with Shane 2026-10-20: one scheduler fiber loads reminder times on boot, keeps them in memory, is updated and woken when preferences change, sleeps until the next reminder; at the time it runs SendDueReminders (orchestration: what is still due today -> one notice per user -> outbox rows) and records notifications_reminders_sent(user, slot, day) so restarts neither repeat nor skip. Outbox loop: no fixed 30s poll; sleeps until woken or the earliest retry is due; rolls up rows per device for 5s (test notifications skip the wait).
