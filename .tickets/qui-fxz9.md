---
id: qui-fxz9
status: closed
deps: [qui-bnlv, qui-og7o]
links: []
created: 2026-12-24T10:41:36Z
type: task
priority: 1
assignee: lispmeister
---
# M6 — Connect a Blood client to a local HyperDHT server over Noise and UDX

Implement the direct PEER_HANDSHAKE envelope, known-key client connection and encrypted stream exchange against an existing JavaScript HyperDHT peer. Use an isolated test network and explicit local endpoint. Discovery integration follows the M5 lookup API.

## Acceptance Criteria

Exercise the pinned JS HyperDHT server and a native Blood client with real UDP, Noise IK, agreed stream IDs and a bidirectional encrypted message. Test rejected identities and deadlines, document limits. No external DHT traffic.


## Notes

**2026-12-24T10:48:23Z**

Implemented reusable direct_connect, direct_write, direct_end, direct_pump and direct_close on a pinned IPv4 peer, with source and transaction checks, same-socket UDX adoption, bounded retries, deadline and linear cleanup. The HyperDHT fork documents these APIs in DIRECT.md. Eight HyperDHT VM and native tests pass in the isolated workspace with clean check/lint. Built dht_direct.main and ran node interop/dht/direct/verify.mjs against locked HyperDHT 6.29.0, DHT-RPC 6.26.2 and udx-native 1.19.2, passing all 5 tests. Actual encrypted records (32769 and 24577 bytes), both identities and IDs, rejected identities, timeout and exact retransmissions verified on loopback. Awaiting parent integration.

**2026-12-24T10:55:44Z**

Published hyperdht 5978faf and libudx 05c1926, included in 42c361e. The combined direct and discovery driver passed 8/8 tests, including wrong identities, silent peers and malformed endpoints.
