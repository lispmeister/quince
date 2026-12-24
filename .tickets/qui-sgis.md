---
id: qui-sgis
status: closed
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

**2026-12-24T15:52:32Z**

The macOS ARM64 application and transfer step passed on job 159543519783 at 29bad1f. The clean Linux 101ea34 run delivered both directions at 372,768,768 and 464,519,168 verified bytes of 1 GiB. The installed archive also passed on disk with 128 MiB at 48,234,496 and 93,323,264 verified bytes.
