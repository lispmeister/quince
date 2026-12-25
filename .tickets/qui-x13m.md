---
id: qui-x13m
status: closed
deps: []
links: []
created: 2026-12-25T06:41:03Z
type: bug
priority: 2
assignee: lispmeister
---
# Restore interrupted attachment publications after account copy

Resolve B01 for the three crash windows with safe digest and path checks.

## Acceptance Criteria

Reconcile or report pending targets even when inodes change. Validate copied and invalid targets with Blood tests.


## Notes

**2026-12-25T07:17:02Z**

The compiled restore test reconstructed private-only, linked, split-copy and final-only windows. Valid copies were recoverable, repeated restoration was stable, and missing or changed bytes produced explicit rejections.
