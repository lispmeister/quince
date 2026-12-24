---
id: qui-bziu
status: in_progress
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
