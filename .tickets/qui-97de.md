---
id: qui-97de
status: closed
deps: []
links: []
created: 2026-12-24T08:05:16Z
type: task
priority: 2
assignee: lispmeister
---
# M4 — Establish the libudx reference test baseline

Use an isolated libudx checkout. Own interop/udx/reference/ only. Identify the reference revision from Quince dependencies and the dependency assessment.

## Acceptance Criteria

Record revision and reproducible Linux build and loopback test commands, results and available loss and reordering cases. Flag unresolved revision mappings.

## Notes

**2026-12-24T08:10:39Z**

Verified the npm integrity and CMake mapping from udx-native v1.19.2 (636d838) to libudx 25b063b and libuv v1.48.0 (e9f29cb). The upstream C suite passed 24/24 enabled tests. The locked Node stream suite passed 27/27 tests and 114/114 assertions. Repeated from a clean temporary directory using interop/udx/reference/run.sh. Use C17 for GCC 16. The reference README distinguishes simulated send pressure, MTU probe loss, packet reordering and teardown after loss. The prebuilt npm binary has no independently reproduced build attestation.
