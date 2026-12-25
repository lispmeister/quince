---
id: qui-97kc
status: closed
deps: []
links: []
created: 2026-12-25T06:41:03Z
type: bug
priority: 2
assignee: lispmeister
---
# Keep grants fresh and retry temporary account contention

Resolve B03–B05 for the private directory and manual worker.

## Acceptance Criteria

Fresh grants work on first use, lock contention is retried and genuine revocations fail closed.


## Notes

**2026-12-25T07:17:02Z**

Directory grants are live at connection time. Idle workers and directory service survived 4.2 seconds of root lock contention and served mail and directory requests after release. Actual revocation stopped the manual worker. Delivery workers keep the claim and retry result recording on a busy account.
