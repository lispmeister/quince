---
id: qui-jk02
status: closed
deps: []
links: []
created: 2026-12-24T11:41:07Z
type: task
priority: 1
assignee: lispmeister
---
# P2 — Discover NAT mappings and negotiate direct or relayed mail by key

Implement address classification and sampling, trusted bootstrap and public network configuration, automatic rendezvous, coordinated NAT punching, negotiated fallback with private pairing credentials and no manually shared ports or tokens.

## Acceptance Criteria

Two independent native accounts deliver signed mail by recipient key across isolated gateways. Test stable and unfavorable mappings and automatic encrypted fallback. Verify reference interoperability and limits.


## Notes

**2026-12-24T11:52:14Z**

Added bogon classification and rolling NAT sampling to dht-rpc 3b0e451. Both engines pass all 29 DHT tests with zero lint findings. Utility runner now verifies 799 cases against locked modules, including all 400 consecutive sampler transitions.

**2026-12-24T12:05:18Z**

Verified automatic direct delivery on stable NAT plus automatic encrypted relay on one-way, fully blocked and randomized mappings in four disposable Linux topologies. HyperDHT d58ede1 requires encrypted mutual confirmation for paired native routes.

**2026-12-24T12:10:17Z**

Added full stock JS blind-relay integration on the isolated bridge. All five gateway cases passed for native mail, including bidirectional blocked-path delivery on the same JavaScript relay port. Each direction used a distinct token selected by the receiver.
