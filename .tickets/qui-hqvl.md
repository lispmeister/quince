---
id: qui-hqvl
status: closed
deps: [qui-d4e0]
links: []
created: 2026-12-24T10:26:08Z
type: task
priority: 1
assignee: lispmeister
---
# M3 — Implement the two-message Noise IK handshake

Use noise_curve_ed and the pinned symmetric operations to exchange Noise_IK_Ed25519_ChaChaPoly_BLAKE2b messages with the known responder. Maintain transcript and split keys.

## Acceptance Criteria

Match JavaScript sessions as initiator and responder, reject wrong responder, invalid keys and damaged frames. Exercise Blood peers with disposable keys.


## Notes

**2026-12-24T10:35:05Z**

Published d3406e2 at lispmeister/noise-handshake. Four deterministic IK tests passed in VM and native. The live adapter exchanged fully authenticated messages with actual HyperDHT NoiseWrap in both roles and as Blood peer pairs, using fresh OS-generated identities and ephemeral keys. All nine session checks passed including wrong responder, invalid authentication, version and truncation.
