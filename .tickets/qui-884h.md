---
id: qui-884h
status: closed
deps: [qui-20vj, qui-ien1, qui-og7o, qui-izvb]
links: []
created: 2026-12-24T10:37:21Z
type: task
priority: 1
assignee: lispmeister
---
# M4 — Verify reliable streams under loss and reordering

Exercise the integrated UDX library on loopback with the pinned addon. Verify bidirectional delivery and document limitations.

## Acceptance Criteria

Reproduce results from a clean checkout, check transfer integrity, retransmissions, backpressure and shutdown. Record CI evidence and revisions.


## Notes

**2026-12-24T10:41:12Z**

Local d1482ba passed 18 UDX tests per engine, check, lint, both builds, packet test and five stream tests. Each direction transferred 393247 bytes with forced loss, reorder, duplication and backpressure, with SHA-256 and EOF verification. Confirming remote checkout and CI.

**2026-12-24T10:44:21Z**

Fresh recursive checkout 2674b409fcbf9defa818e24d20ad65624df78e7f pinned libudx d1482ba on 25b063b. Linux x86-64, Node 26.15.1, udx-native 1.19.2, Blood 0.0.22. Both engines passed 147 tests with clean check, lint, builds and all M1–M3 runners. UDX packet and five stream tests passed. Each of four pairings recovered 393247 bytes in both directions after loss, reorder and duplication. Write backpressure, SHA-256 integrity and EOF verified, plus Blood retransmission counters. This verifies loopback behavior with fixed MTU and AIMD, not upstream congestion algorithm parity. CI passed https://github.com/lispmeister/quince/actions/runs/51567824020
