---
id: sla-u37m
status: closed
deps: []
links: []
created: 2026-10-20T22:53:55Z
type: task
priority: 2
assignee: Shane Keulen
parent: sla-8swd
---
# e2e suite passes on both implementations; compare them in an HTML report


## Notes

**2026-10-21T00:18:16Z**

Both implementations pass 40/40 e2e (desktop + iPhone WebKit) and all unit suites at 100%. Comparison report: ~/tmp/investigations/livestore-app/comparison.html. Numbers: prod code 11,195 vs 12,296 non-blank lines; download 163 KB vs 820 KB gz; reload 50 vs 72 ms locally, 831 vs 218 ms at 150 ms latency (worker requests may not be throttled); taps 50 ms both.
