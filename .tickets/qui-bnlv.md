---
id: qui-bnlv
status: in_progress
deps: [qui-wqyj, qui-93ss, qui-6s9d, qui-hqvl]
links: []
created: 2026-12-24T10:26:08Z
type: task
priority: 1
assignee: lispmeister
---
# M3 — Verify HyperDHT encrypted sessions end to end

Drive JavaScript NoiseWrap and native IK with HyperDHT payloads, then exchange ordered data over the external encrypted stream.

## Acceptance Criteria

Verify all four client and server combinations, transcript hashes, peer identities, holepunch secret, stream IDs and reciprocal keys. Test failure cases and record clean checkout CI evidence.


## Notes

**2026-12-24T10:36:43Z**

Merged Noise payload, IK, HyperDHT wrapper and encrypted streams on the dependency forks. Both engines passed 129 tests, check and lint passed. The Noise runner passed upstream handshakes, payloads, HyperDHT messages and streams, 436 payload comparisons, two stream tests and nine live session tests. Checking the public checkout next.
