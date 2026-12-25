---
id: qui-mlrs
status: closed
deps: []
links: []
created: 2026-12-25T06:57:29Z
type: task
priority: 2
assignee: lispmeister
---
# Exercise native mail on public HyperDHT with a pinned local relay

Keep public registration and peer discovery independent of project-owned nodes. Direct UDP between the two disposable accounts on this host times out after authenticated negotiation.

## Acceptance Criteria

Exercise delivery both ways via public network discovery. Only explicitly configured dual-port loopback relays may be local. Never accept private DHT referrals or a peer-supplied relay endpoint.


## Notes

**2026-12-25T07:17:02Z**

Read-only public checks received 3 of 3 PING responses and a usable FIND_PEER result. Public registration, discovery and signed mail in both directions passed on one machine with a pinned native loopback relay. Public referrals and unpinned addresses remain restricted. Two physical hosts shared the observed public IP and completed authenticated negotiation, but direct UDP probes timed out. Separate WAN delivery is unverified.
