---
id: qui-ox0d
status: closed
deps: [qui-bnlv]
links: []
created: 2026-12-24T10:47:29Z
type: task
priority: 1
assignee: lispmeister
---
# M6 — Resolve a peer by key and connect through a HyperDHT rendezvous node

Use the M5 client to resolve a target from a trusted local bootstrap address. Send the Noise request through a HyperDHT node holding the signed record and open a direct UDX connection to the authenticated responder.

## Acceptance Criteria

An isolated JavaScript HyperDHT server announces itself. Blood receives only seed endpoint and expected peer key. The server and client exchange encrypted data, check both identities, reject missing targets and enforce deadlines. Reproduce in CI.


## Notes

**2026-12-24T10:53:05Z**

Implemented discovery_connect with one absolute deadline, filtered bootstrap, bounded contact lookups, expected peer key verification and forwarded Noise reply handling. The endpoint must be permitted by policy and advertised inside the authenticated Noise payload. A locked JS server signed its announcement through a separate persistent localhost HyperDHT.bootstrapper. Blood received only bootstrap port and public key, then delivered 32769 bytes and received 24577 bytes directly over encrypted UDX. Missing targets and a 250 ms silent bootstrap deadline were tested. Three consecutive full 8/8 direct+rendezvous verify runs, 10/10 isolated HyperDHT VM and native tests, check and lint clean. Directly reachable IPv4 only. Awaiting parent integration.

**2026-12-24T10:55:44Z**

Published 53bb78c and 42c361e in hyperdht. The isolated direct driver passed 8/8, including successful key-only discovery, a missing peer and a silent seed meeting the overall deadline. All 23 integrated HyperDHT tests passed VM and native with clean check and lint.

**2026-12-24T10:59:09Z**

CI passed the direct and discovery driver on af9684b https://github.com/lispmeister/quince/actions/runs/51570161399. The optional NAT lab reported unsupported runner capabilities. Local namespace verification is recorded separately in qui-dxcg.
