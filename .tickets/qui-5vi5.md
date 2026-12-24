---
id: qui-5vi5
status: open
deps: [qui-vg31, qui-yue4]
links: []
created: 2026-12-24T08:05:16Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Implement the Blood unsigned integer codec

Own the Blood package and native tests in the Compact Encoding fork. Apply the validated package layout. Coordinate any Quince pin changes with the integration owner.

## Acceptance Criteria

Test size, exact 13-byte sequence, decode, cursor and truncated input. Pass VM and native tests, check and lint. Push the fork revision.
