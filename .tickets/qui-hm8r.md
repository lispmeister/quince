---
id: qui-hm8r
status: in_progress
deps: []
links: []
created: 2026-12-24T11:41:07Z
type: task
priority: 1
assignee: lispmeister
---
# P2 — Maintain reachable HyperDHT registrations and walk referrals

Extend HyperDHT for durable, multi-seed public-key discovery. Iteratively contact verified allowed referrals. Maintain signed route registrations, refresh, reannounce and withdraw. Support observed external IPv4 addresses with a reachable seed. Provide dispatcher for routed native negotiation.

## Acceptance Criteria

Test against isolated real JS seeds including multi-hop, refresh/replacement/withdrawal, transient loss and authorized peer negotiation. No public traffic during tests. Provide native binding API for Quince.


## Notes

**2026-12-24T11:52:14Z**

Imported caller-owned DHT socket transactions and completed IK transcript API. Pins 3b0e451 (with sampler) and 3475024 are published on blood-port.
