---
id: qui-poro
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 3
assignee: lispmeister
---
# J04 Keep archived rule reorder a permutation

Resolve J04 from qui-1vmv in docs/code-review-71aa396.md. Keep archived rule reorder a permutation.

## Acceptance Criteria

Repeated or invalid IDs cannot add, lose or duplicate stored rules.


## Notes

**2026-12-24T20:57:03Z**

Rule reordering consumes distinct stored IDs and appends unlisted rules in their original relative order. Unknown, duplicate and malformed IDs leave storage unchanged and return HTTP 400. Compiled rule storage and HTTP handler tests passed.
