---
id: qui-sgis
status: in_progress
deps: []
links: []
created: 2026-12-24T15:24:14Z
type: bug
priority: 1
assignee: lispmeister
---
# Give outgoing mail priority between file sessions to the same peer

macOS ARM64 job 159529472898 timed out waiting for reverse mail while repeatedly reconnecting to pull from that same key.

## Acceptance Criteria

Prevent competing simultaneous user sessions for the same key. Repeat the two-way test under slow checkpoints and verify the hosted job.


## Notes

**2026-12-24T15:24:57Z**

macOS ARM64 job 159529472898 failed waiting for the reverse message. Reused the per-destination lock across dialers and check for due mail before each file slice. The 1 GiB fixture now checks both directions complete while the transfer is in progress.
