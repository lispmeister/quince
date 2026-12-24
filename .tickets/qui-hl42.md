---
id: qui-hl42
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 2
assignee: lispmeister
---
# C01 Require concurrent mail during transfer in native CI

Resolve C01 from qui-1vmv in docs/code-review-71aa396.md. Require concurrent mail during transfer in native CI.

## Acceptance Criteria

A required test exercises both directions before completion without optional NAT tools.


## Notes

**2026-12-24T20:58:28Z**

Run the required bidirectional delivery checks on a 1 GiB file independently of optional NAT tooling. Both messages arrived before completion in the local test.
