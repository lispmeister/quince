---
id: qui-fdgv
status: closed
deps: [qui-fphj]
links: []
created: 2026-12-24T10:42:38Z
type: task
priority: 1
assignee: lispmeister
---
# M5 — Serve authenticated DHT peer records in a bounded cache

Use the signed peer record API to answer validated incoming external FIND_PEER, LOOKUP, ANNOUNCE and UNANNOUNCE requests. Store bounded records and refresh commitments with expiry. Enforce sender token and signature checks.

## Acceptance Criteria

Exercise valid lookup, announce, unannounce, expiry, refresh, duplicate and invalid signatures and tokens, with VM and native tests.


## Notes

**2026-12-24T10:47:53Z**

HyperDHT blood-port local e58c3c9 on d4a61c5 implements PeerCache.new, with_limits, len, expire and reply. Uses validated external DHT-RPC requests, sender-bound tokens and receiver-bound signatures before storing. Supports self and group records, replacement by key, authenticated deletion, target-bound single-use refresh, invalid-token error 2 and tokenless write acknowledgements. Defaults to 65,536 entries with exact 20-minute lazy expiry and deterministic selection of at most 20 records, versus Node's generational cleanup and random selection. One expiry index entry and at most one commitment per live record. Blood 0.0.22 check and lint clean. All 15 HyperDHT tests passed VM, native and native --release including five cache tests, fixed public JS signed records, same-time eviction, bounds, stale or invalid credentials, refresh replay and expiry. Only the two cache files are committed. Integration owns the dht_rpc manifest entry and live JS comparisons.

**2026-12-24T10:52:22Z**

Published aa0e32e in hyperdht. The JS client verified successful writes and withdrawals plus invalid token and signature rejection on the Blood node.
