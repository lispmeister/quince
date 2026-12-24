---
id: qui-jqkz
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 1
assignee: lispmeister
---
# N01 Keep old attachment links bound to original files

Resolve N01 from qui-1vmv in docs/code-review-71aa396.md. Keep old attachment links bound to original files.

## Acceptance Criteria

Old URLs never return a second publication, stale paths clear, and regression tests pass.


## Notes

**2026-12-24T20:58:28Z**

Reserve original and alternate names for the life of each publication. Hide moved paths and reject ambiguous historical URLs. The recovery test checks that an archived report URL stays unavailable when the same peer sends a different report.
