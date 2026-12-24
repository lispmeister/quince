---
id: qui-zhmh
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 2
assignee: lispmeister
---
# N05 Release destination lock between manual worker polls

Resolve N05 from qui-1vmv in docs/code-review-71aa396.md. Release destination lock between manual worker polls.

## Acceptance Criteria

An idle manual worker permits fetching from its peer while overlapping attempts remain excluded.


## Notes

**2026-12-24T20:58:28Z**

Hold the per-destination session lock only while sending. A manual fetch succeeded from the same peer while an idle worker continued polling.
