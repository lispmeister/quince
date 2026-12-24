---
id: qui-5vi5
status: closed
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

## Notes

**2026-12-24T08:45:44Z**

Added compact_encoding uint_size, uint_encode and uint_decode in lispmeister/compact-encoding@19e08274166755f927a741fcc196efb764d2dbd2 on blood-port. Blood 0.0.22 passed all four VM, native and release-native tests, check and lint. npm test passed all 48 original groups and 250 assertions. Native values span u64. Comparison to JavaScript uses safe integers. Reader truncation consumes only the marker as upstream does.
