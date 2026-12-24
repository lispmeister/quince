---
id: qui-fmgn
status: closed
deps: [qui-93ss, qui-wqyj]
links: []
created: 2026-12-24T10:37:21Z
type: task
priority: 1
assignee: lispmeister
---
# M5 — Implement signed peer records for HyperDHT

Implement lookup, find-peer, announce and unannounce value codecs and authentication helpers in hyperdht based on lib/persistent.js and lib/messages.js.

## Acceptance Criteria

Verify bytes with locked HyperDHT, including relay addresses and refresh tokens. Compare signatures and wrong-key, changed-record and wrong-token rejection. Run VM and native tests.


## Notes

**2026-12-24T10:43:07Z**

HyperDHT blood-port local d4a61c5 on b3b9a63 implements peer / find-peer, lookup with legacy bump fallback, announce and unannounce values and authentication. Includes separate command namespaces, refresh commitments, three-relay storage cap and drift check for the unsigned bump. Blood 0.0.22 check, lint and all ten HyperDHT tests passed VM, native and native --release. Splitting the original combined signature test kept both VM cases within the per-test byte budget. Built dht_records.main in isolation and ran node interop/dht/records/verify.mjs ADAPTER. All 246 checks passed against locked HyperDHT with public fixtures and in-memory Persistent handlers, covering signature and key mismatch, changed peer and refresh, wrong token, self and group records, and truncation. Refresh-only codec and _onrefresh transition tested separately because the locked onannounce constructs its signable payload before the peerless branch. Ready for integration.

**2026-12-24T10:52:22Z**

Published 3158352 in hyperdht. All 246 record comparisons and the two-way loopback network test passed.
