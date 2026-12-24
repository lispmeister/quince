---
id: qui-6s9d
status: closed
deps: [qui-copj]
links: []
created: 2026-12-24T10:26:08Z
type: task
priority: 1
assignee: lispmeister
---
# M3 — Frame encrypted Holepunch streams

Add the pinned hyperswarm-secret-stream fork. Implement external handshake stream IDs, header and length-framed SecretStream records plus unordered datagram framing.

## Acceptance Criteria

Verify bidirectional byte and frame interoperability with the pinned implementation including fragmented reads, authentication failures, and shutdown using the Blood sodium primitives.


## Notes

**2026-12-24T10:32:00Z**

Hyperswarm secret-stream fork commit 0dfb23c2ecf79c1705b8b3b77b41f2b35183c1b6 on v6.9.1 upstream 3df4ba95. API and protocol notes in BLOOD.md. Linux x86-64, Blood 0.0.22, Node v26.15.1. In a disposable workspace with the merged hypercore-crypto primitives, blood test --engine vm hyperswarm_secret_stream and --engine native both passed five tests. Check, lint and blood build noise_stream.main passed. node interop/noise/stream/verify.mjs ADAPTER passed both JS sender roles with reciprocal public fixture keys, JS Bridge raw stream and simulated UDX datagram transport. Covered one-byte fragments, coalescing, empty messages, a 70001-byte payload, bad IDs, wrong keys, damaged and replayed records, truncated EOF, half-close and unordered datagrams. Separate end-to-end live IK coverage remains with qui-bnlv.

**2026-12-24T10:34:13Z**

Published 1065045 on lispmeister/hyperswarm-secret-stream. Integrated adapter passed in both sender roles using the actual JS external handshake implementation.
