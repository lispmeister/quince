---
id: qui-sxlp
status: closed
deps: []
links: []
created: 2026-12-25T08:20:57Z
type: bug
priority: 1
assignee: lispmeister
---
# Keep CLI identity checks available during active file transfers

During --bench 8 on a busy filesystem, buyer transfers failed with a private identity error while the service was committing progress. Investigate lock contention and make status checks reliable.

## Acceptance Criteria

Exercise CLI calls under a held account lock, preserve identity permission checks, log the reproduction and rerun benchmark scenarios.


## Notes

**2026-12-25T08:24:53Z**

The --bench loss-path status error reproduced on demand by holding the account lock for 4.2 seconds. Startup now allows up to 5,000 attempts, differentiates EAGAIN from invalid keys and keeps the normal service lock budget. The 64 MiB driver failed at this assertion before the change, then passed with the original identity. All four --bench 8 routes passed on the fixed binary.
