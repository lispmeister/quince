---
id: qui-bnlv
status: closed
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

**2026-12-24T10:39:08Z**

Fresh recursive clone of Quince 33630f72437565d9a53025f9a78ee233b271cd32, with noise-handshake d3406e2, hyperswarm-secret-stream 1065045 and hyperdht b3b9a63. Linux x86-64, Blood 0.0.22, Node 26.15.1. All 129 tests passed under both engines, check, lint, adapter builds, M1, M2 and M3 runners passed. Upstream handshake, payload, HyperDHT messages and streams passed 54 tests. Cross-language payloads passed 436 checks plus two stream and nine session tests. Authenticated messages crossed both directions for JS/JS, JS/Blood, Blood/JS and Blood/Blood on in-memory transports. Wrong responder, corrupted flights, truncated input and unsupported versions were rejected. CI https://github.com/lispmeister/quince/actions/runs/51567090827 passed.
