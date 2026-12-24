---
id: qui-1acp
status: closed
deps: [qui-gsku]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Coordinate shared codec interfaces and exports

The Quince integration owner alone maintains shared types, exports, manifests, shared interop driver and gitlinks. Keep the uint_size, uint_encode(mut Bytes, value) and uint_decode(mut Reader) contract available. Coordinate any common failures and nested codec interfaces before parallel container work.

## Acceptance Criteria

Publish a tested composition example, malformed-input contract and per-family fixture convention in the fork. Verify existing uint consumers on both engines. Keep implementation changes in family modules.

## Notes

**2026-12-24T08:58:43Z**

Published composition_tests.blood, the shared cursor contract and fixture conventions in lispmeister/compact-encoding@44405cd7c98ca2046e17ebd5874868d3a5f3c4e3. Combined workspace with 0.0.22 passed all 48 tests on VM and native, check, lint and adapter build. The runner passed all 44 cross-language tests including the existing uint CLI. Includes 23/48 upstream groups to date.
