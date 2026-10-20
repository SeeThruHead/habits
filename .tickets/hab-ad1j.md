---
id: hab-ad1j
status: closed
deps: [hab-t4nr]
links: []
created: 2026-10-18T18:49:26Z
type: task
priority: 1
assignee: Shane Keulen
parent: hab-my7h
---

# Client framework: typed RPC from FoldKit commands

RpcClient for app/Api.ts inside FoldKit Commands, fully typed across the wire; feature client/ folder conventions.

## Notes

**2026-10-20T15:27:12Z**

Done in practice: every Command calls the server through the typed RpcClient (client/api/ApiClient.ts).
