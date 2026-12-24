---
id: qui-5pe9
status: closed
deps: [qui-fphj]
links: []
created: 2026-12-24T10:42:30Z
type: task
priority: 1
assignee: lispmeister
---
# M5 — Verify signed discovery on an isolated mixed HyperDHT network

Connect the routing table and transaction socket to a bounded peer cache. Join isolated JS HyperDHT bootstrap nodes and exercise ping, find-node and signed peer announcements and lookups without outside traffic.

## Acceptance Criteria

Demonstrate native participation and two-way interoperability on loopback. Verify client and server identity, token and signature checks, removal, malformed requests and timeout behavior. Record revisions and CI evidence.


## Notes

**2026-12-24T10:52:22Z**

Integrated dht-rpc 417ffcd and hyperdht 86221ff. Both engines passed all 28 DHT tests with Blood 0.0.22. The isolated mixed network, 400 packet checks, 246 record checks, three-endpoint retry and cancellation probe, blood check and blood lint all passed locally. Static IPv4 with explicit bootstrap and address filtering.

**2026-12-24T10:55:44Z**

Fresh recursive checkout of ea35859 passed pin and history checks, 171 tests each on Blood 0.0.22 VM and native, check, lint and all five interoperability runners. CI passed https://github.com/lispmeister/quince/actions/runs/51569626637
