---
id: qui-hm8r
status: closed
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

**2026-12-24T11:55:46Z**

Borrowed DHT transactions, pre-split IK hash and maintained HyperDHT rendezvous ready in temporary forks (4f940c1, a1aa2e6, 81ddd0b, 52e7622). Native dht_maintained.main currently passes all four isolated JS tests with real 6.29.0 relays. Cases cover loss/retry, port replacement, refresh, withdrawal, referral chains and cycles, denied initiators and both endpoints remapped by a loopback UDP translator. Successful connections negotiate two encrypted PEER_HOLEPUNCH rounds before a confirmed one-byte probe and bidirectional encrypted UDX.

**2026-12-24T11:59:47Z**

Final isolated validation on Blood 0.0.22 succeeded. dht_rpc 27/27, noise_handshake 10/10 and hyperdht 31/31 on both VM and native. Check and lint clean. Native dht_maintained.main against interop/dht/maintained/verify.mjs passed 8/8 using 127.0.0.1 only, including JavaScript NoiseWrap and SecurePayload as both sender and receiver, wrong echo, changed source, and denied referral. HyperDHT follow-up 36b8858 bounds unacknowledged registration history, adds deterministic JS codec fixtures, and documents lifecycle. One stream per descriptor, stable mappings only for probes. Relay fallback reuses the unsplit authenticated session.

**2026-12-24T12:01:03Z**

Integrated final HyperDHT pin 957f752. All DHT runners passed including 8 maintained tests. 31/31 HyperDHT tests on VM and native. Published the tested fork revisions.

**2026-12-24T12:01:44Z**

Reopened to verify unmodified JS firewalled endpoints and avoid stale rendezvous routes monopolizing retries.

**2026-12-24T12:08:17Z**

Follow-up fix in private HyperDHT 70ab704. A silent stale forwarding record no longer blocks later candidates. UNKNOWN peers can complete encrypted sampling from a dedicated same-host port via coordinated_destination with endpoint filtering. Supplied pairing tokens, plaintext Noise buffers and peer tokens are wiped on release. 11/11 isolated maintained tests passed, including both stock hyperdht 6.29.0 firewalled directions via dht.connect and dht.createServer, plus stale-first failover. 31/31 HyperDHT VM and native tests passed. No public traffic.

**2026-12-24T12:10:17Z**

Integrated 003cb52 and reran all 11 maintained tests including stock JS peers and a stale forwarding route. 31/31 HyperDHT tests on both engines. Release service passed key-based delivery, revocation, MIME and all five NAT scenarios.
