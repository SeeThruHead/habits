---
id: hab-24dq
status: closed
deps: []
links: []
created: 2026-10-20T22:40:06Z
type: bug
priority: 2
assignee: Shane Keulen
parent: hab-my7h
---
# A scroll that starts on a row never fires the hold


## Notes

**2026-10-20T22:40:06Z**

Prod log 2026-10-20 22:26-22:27: Processed food and Cigarettes (avoid) got slips that were taken back seconds later. iOS WebKit does not send pointerleave when a touch becomes a scroll, so the 450ms hold timer fired. A press is now cancelled when the finger moves more than 10px or the page scrolls; a cancelled press also ignores the click. Touch moves are always listened for, since the first moves can arrive before the render that marks the row as held. e2e: Starting a scroll on an avoided habit does not record a slip (fails without the fix on desktop and iphone).
