---
id: sla-v8va
status: closed
deps: []
links: []
created: 2026-10-21T00:13:36Z
type: task
priority: 2
assignee: Shane Keulen
parent: sla-8swd
---
# A replaced or restored server makes the phone start over from the server's data


## Notes

**2026-10-21T00:13:36Z**

The server keeps a backend id (framework_backend, made by SQLite once) and sends it with every page and push. The phone remembers it per store; a different id, or a server that is behind the phone (pull cursor past the log's head, or a push whose parent is past it, as after restoring an older backup), is a BackendIdMismatchError, so LiveStore clears the phone's copy and the app reloads and pulls fresh. Probe on a real server and Chromium profile: back up, add a habit on the phone, restore the backup, reload: the phone resets to the server's state. Found: with a phone connected the server took ~20s to stop on SIGTERM (the open live pull).
