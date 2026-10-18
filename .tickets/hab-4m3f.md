---
id: hab-4m3f
status: closed
deps: []
links: []
created: 2026-10-18T18:49:26Z
type: task
priority: 0
assignee: Shane Keulen
parent: hab-my7h
---

# Framework: end-to-end transport test

RPC over HTTP with a session cookie works and without one fails Unauthenticated; MCP tools/list and tools/call with a bearer token work and without one return 401. Same handlers behind both.

## Notes

**2026-10-18T18:50:32Z**

RPC via RpcClient over the web handler with session cookie; Unauthenticated without. MCP initialize/tools.list/tools.call with bearer; 401 without. Actor reaches tool handlers through the HTTP bearer middleware.
