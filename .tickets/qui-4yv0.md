---
id: qui-4yv0
status: closed
deps: [qui-8w1e, qui-wqyj]
links: []
created: 2026-12-24T10:37:21Z
type: task
priority: 1
assignee: lispmeister
---
# M5 — Route isolated DHT-RPC queries in Blood

Add an IPv4 Kademlia routing table with bounded buckets, nearest-peer lookup, bootstrap and internal ping and find-node request handling in dht-rpc.

## Acceptance Criteria

Verify routing and discovery against pinned JavaScript in a loopback-only network. Test nearest peers and malformed or stale replies with native tests.


## Notes

**2026-12-24T10:52:22Z**

Published 5bdc33f in dht-rpc. Nearest peers compared to the JS Kademlia table on a two-bootstrap loopback HyperDHT network. Native and VM tests passed.
