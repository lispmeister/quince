---
id: qui-cyxm
status: closed
deps: []
links: []
created: 2026-12-24T11:07:33Z
type: task
priority: 1
assignee: lispmeister
---
# M9 — Receive mail by public key through an isolated HyperDHT rendezvous

Register a native listener using a signed self announcement with an explicit HyperDHT bootstrap node and accept a routed client handshake on the advertised socket.

## Acceptance Criteria

Demonstrate native-to-native encrypted SMTP delivery using only a local JS seed endpoint and expected peer key. Check whitelist and bind observed and advertised addresses. No public traffic.


## Notes

**2026-12-24T11:13:16Z**

Added dht_rpc.Socket.release and hyperdht.announced_listen/announced_accept. The same bound UDP descriptor acquires a token, registers a signed self announcement and receives a routed Noise handshake. Checked the local endpoint echoed by the seed, origin and node ID of its forwarded request, both authenticated address offers and the authorized sender key. The listener serves one connection without refresh or withdrawal. In a disposable workspace built the real quince.main CLI and both DHT adapters. node interop/app/discover.mjs /path/to/quince passed delivery and whitelist denial (2/2) using only a locked JS HyperDHT 6.29.0 bootstrapper and two fresh Blood CLI instances. Rechecked JS direct and routed 8/8 and responder 4/4. Both engines passed all 39 HyperDHT and DHT-RPC tests with clean check/lint. See DIRECT.md in the fork. Awaiting parent integration.

**2026-12-24T11:14:18Z**

Published dht-rpc 800329a and hyperdht cdac6c8. Integration with the compiled CLI passed both JS seed tests, all 39 library tests per engine, the mixed DHT runner, release application and real two-network SMTP lab. A new registration replaces the prior route. A single use or timeout leaves it to expire at the seed.
