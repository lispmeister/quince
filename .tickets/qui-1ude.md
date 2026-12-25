---
id: qui-1ude
status: in_progress
deps: []
links: []
created: 2026-12-25T14:43:46Z
type: task
priority: 1
assignee: lispmeister
---
# Measure and stabilize slow relayed attachment recovery

Investigate the long pauses and lost time seen on the residential relay, including restart behavior. Avoid changing wire semantics or authorization.

## Acceptance Criteria

Reproduce under controlled conditions, regression test any fixes, and exercise a larger live transfer using temporary grants. Record both directions, reconnects and cleanup.


## Notes

**2026-12-25T14:48:20Z**

Isolated network reproduced slow relay stalls. A private copy of the Blood --bench driver ran only the relay scenario with netem delay 110ms and rate 280kbit on both router WAN egress links. At 4 MiB, the original build committed 786432 bytes before the first session timed out. A queued note missed the 40-second inbox deadline in both the original and a retry-only experiment. Collecting controls separately from the acceptance test.

**2026-12-25T14:53:53Z**

The old version needed an extended measurement window to deliver the note in 98086 ms. The candidate completed the same 4 MiB workload in 205993 ms with the note at 5693 ms. A second equivalent experiment took 207101 ms and 5525 ms. All used six relay connections. Added a reusable isolated --slow-relay check and unit coverage of range selection and progress-sensitive retry.
