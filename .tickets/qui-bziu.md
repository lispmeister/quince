---
id: qui-bziu
status: closed
deps: []
links: []
created: 2026-12-24T11:16:04Z
type: bug
priority: 1
assignee: lispmeister
---
# Wait for scheduled UDP delivery in the DHT socket probe

On macOS ARM64 CI the DHT socket probe returned status 3 after a single nonblocking receive. Permit scheduler latency without advancing the simulated RPC time. Log the finding.

## Acceptance Criteria

Use bounded event waits while checking TID, source, retry count, wrong-source and stale replies. Exercise on Linux and macOS CI.


## Notes

**2026-12-24T11:16:35Z**

Identified status 3 at the first positive reply check on macOS ARM64, Actions 51572540835 job 159394495319. Added bounded waits for successful deliveries and short quiet windows for invalid or stale datagrams. The simulated clock is unchanged. Probe passed 50 consecutive Linux runs on Blood 0.0.22.

**2026-12-24T11:20:14Z**

Before the fix, macOS job 159396736323 at 5d4db0c failed at the first request with status 1. This is another instance of the same single-poll assumption. After the fix the full DHT driver passed on Linux from the updated public checkout of 931dbb3.

**2026-12-24T11:24:02Z**

Resolved in 931dbb3. The full DHT suite passed on macOS ARM64 and Linux x86-64 https://github.com/lispmeister/quince/actions/runs/51573582646.
