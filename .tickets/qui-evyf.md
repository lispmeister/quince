---
id: qui-evyf
status: closed
deps: []
links: []
created: 2026-12-24T21:18:17Z
type: bug
priority: 2
assignee: lispmeister
---
# Make large adapter fixture I/O deterministic on macOS

During verification of qui-oq0f, macOS job 159713023978 hit spawnSync ETIMEDOUT on the maximum-record compatibility test. Look for blocking fixture I/O and preserve all current comparisons.

## Acceptance Criteria

Large fixture bytes are passed reliably without dropping the timeout or changing the tested cases. Verify repeated local and hosted comparisons.


## Notes

**2026-12-24T21:19:53Z**

Use private files for large framed inputs and their outputs in both affected adapter suites. Preserved all comparisons and the 10s timeout. All 180 tests passed across 40 local suite runs, with no leftover fixtures. Exact cause of the one hosted timeout remains unconfirmed.
