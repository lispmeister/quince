---
id: qui-d8tj
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 2
assignee: lispmeister
---
# N04 Prevent impossible self-addressed file jobs

Resolve N04 from qui-1vmv in docs/code-review-71aa396.md. Prevent impossible self-addressed file jobs.

## Acceptance Criteria

Self QFILE is handled or refused before enqueue. Plain self-mail works.


## Notes

**2026-12-24T20:58:28Z**

Refuse a self-addressed out-of-band attachment before creating a snapshot. Direct mail to the same approved key works. The recovery suite confirms both stage and enqueue reject this selection without leftover jobs.
