---
id: sla-qe88
status: in_progress
deps: []
links: []
created: 2026-10-20T22:53:55Z
type: task
priority: 2
assignee: Shane Keulen
parent: sla-8swd
---
# The phone runs the same steps against its own LiveStore and syncs; LocalLog and SyncEntries are no longer used by it


## Notes

**2026-10-20T23:42:20Z**

The phone runs the same feature steps (features/*/steps.ts, extracted from the handlers) against its own OPFS LiveStore, so a tap is Catalogue.requireHabit, Tracking.recordDone, Catalogue.coverDay in the browser, ending in LiveStore.commit. The LiveStore worker syncs over the /sync RPC. 'Today' is a kernel service: Identity on the server, the saved profile's time zone and cutoff on the phone. LocalLog keeps only the device id and profile; the tap queue and SyncEntries are no longer used by the phone. Offline banner: isConnected is true only while the pull is alive and the last push succeeded; pushes retry every 2s. Findings: (1) Playwright WebKit with a persistent profile freezes in pushManager.getSubscription (main's build too), so the e2e fixture now uses persistent profiles everywhere and hides PushManager on WebKit; ephemeral WebKit has no OPFS. (2) The worker's RPC client sent an unsampled traceparent from LiveStore's no-op tracer, so the server dropped /sync spans; propagation is off for sync calls. (3) Background store refreshes made telemetry batches exceed the 64KB keepalive fetch limit and whole batches were lost; refreshes are untraced. e2e 40/40 (trace steps now check the phone commit and the server's Sync.Push of the named event).
