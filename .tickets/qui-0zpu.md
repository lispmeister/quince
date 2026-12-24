---
id: qui-0zpu
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 3
assignee: lispmeister
---
# N12 Distinguish omitted and explicit empty reply references

Resolve N12 from qui-1vmv in docs/code-review-71aa396.md. Distinguish omitted and explicit empty reply references.

## Acceptance Criteria

Test empty, omitted and populated arrays with appropriate ancestor inheritance.


## Notes

**2026-12-24T20:52:18Z**

Send uses an optional references array. Only an omitted field inherits the ancestor chain from the authenticated sender. Verified omitted, empty and custom arrays end to end through HTTP replies, delivery, detail and thread searches, plus JSON tests for field presence and null rejection.
