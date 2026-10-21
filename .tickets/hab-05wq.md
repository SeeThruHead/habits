---
id: hab-05wq
status: closed
deps: []
links: []
created: 2026-10-21T03:07:06Z
type: bug
priority: 2
assignee: Shane Keulen
parent: hab-my7h
---
# Letting go after a hold to undo ticks the habit again on iPhone


## Notes

**2026-10-21T03:07:06Z**

Staging log: Peloton ticked 03:04:36, hold took it back 03:04:38.728, ticked again 260ms later. On iPhone a long press makes Safari cancel the pointer, which fires pointerleave; LeftRow cleared the press, so the click Safari still sends on release had no record of the hold and logged. Leaving the row now cancels only a pending press and keeps a finished hold, so the click is ignored.
