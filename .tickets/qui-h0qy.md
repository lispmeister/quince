---
id: qui-h0qy
status: closed
deps: []
links: []
created: 2026-12-24T10:51:18Z
type: task
priority: 1
assignee: lispmeister
---
# M9 — Accept incoming authenticated HyperDHT connections

Implement a native responder to the direct connection handshake and expose a duplex stream for Quince.

## Acceptance Criteria

Connect a native client and a JS client over real isolated UDP. Derive peer identity from Noise, enforce authorization, handle teardown and bound waits.


## Notes

**2026-12-24T10:56:42Z**

The HyperDHT fork now has direct_listen/direct_accept with one absolute deadline, observed-address and authenticated-key callbacks, an encrypted denial reply, direct_eof and shared duplex record handling. The listener transfers its socket to one connection and can rebind after close or timeout. It serves its own FIND_PEER without publishing. Interop proof uses node interop/dht/server/verify.mjs <dht_server binary> <dht_direct binary> on 127.0.0.1. Three consecutive 4/4 runs passed with a pinned JS HyperDHT client, sequential native clients on the same identity and port, denied identity and idle deadline. Outgoing client 8/8 tests also passed. Isolated HyperDHT 11/11 VM and native tests, check and lint clean. Single connection only, no handshake reply replay after switching to UDX. Awaiting parent integration.

**2026-12-24T11:02:34Z**

Published 247f3c1 in hyperdht. The combined live suite passed 8 outbound and 4 inbound tests including JS client, native reconnect, refusal and timeout. The listener serves one connection at a time.
