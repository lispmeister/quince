---
id: qui-884h
status: in_progress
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
