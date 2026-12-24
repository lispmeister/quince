---
id: qui-832d
status: closed
deps: []
links: []
created: 2026-12-24T14:54:09Z
type: task
priority: 1
assignee: lispmeister
---
# M13 · Provide optional directory access

Support explicitly configured lookup, publication and withdrawal with approval.

## Acceptance Criteria

Use local directory fixture to verify defaults, opt-in and known-peer operation while offline.


## Notes

**2026-12-24T15:09:30Z**

Directory can proceed independently because returned keys are strictly advisory. M14 still depends on the trust implementation.

**2026-12-24T15:17:23Z**

Private pinned-key QDIR/1 service under a dedicated account. Explicit publish, lookup, list and withdraw only. Advisory lowercase names never resolve for send. Native directory fixture with independent loopback seed passed ownership, opt-in, withheld user grants and known-key delivery during outage.
