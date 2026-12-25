---
id: qui-81ha
status: closed
deps: []
links: []
created: 2026-12-25T06:41:03Z
type: bug
priority: 2
assignee: lispmeister
---
# Send durable recipient cancellation to attachment source

Resolve B02 across restarts without falsely completing cancelled files.

## Acceptance Criteria

Retry an authenticated cancellation until acknowledged, release the sender snapshot and preserve terminal state.


## Notes

**2026-12-25T07:17:02Z**

An authenticated QFILE cancellation now survives restart and revocation. Tested the pending marker, repeated cancellation, failed resume and eventual cleanup after a renewed grant. Both sides released the snapshots without a receipt.
