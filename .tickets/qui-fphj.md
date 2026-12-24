---
id: qui-fphj
status: closed
deps: [qui-8w1e, qui-wqyj]
links: []
created: 2026-12-24T10:32:23Z
type: task
priority: 1
assignee: lispmeister
---
# M5 — Port DHT-RPC wire messages and peer identity

Port DHT-RPC v3 packet encoding in lib/io.js and peer addressing, token and ID helpers in lib/peer.js from locked dht-rpc 6.26.2. Use Compact Encoding and Hypercore Crypto.

## Acceptance Criteria

Compare request and response bytes, IDs and token handling with JavaScript in isolation. Reject malformed inputs in Blood. Include VM, native and adapter tests and describe supported packet fields.


## Notes

**2026-12-24T10:37:42Z**

Implemented dht-rpc blood-port local 00ed13a on 3e6aa62 with sibling Compact Encoding and Hypercore Crypto. BLOOD.md documents v3 request/response field order, sender ID validation, token checking and rotation. Blood 0.0.22 check and lint passed, five tests each passed VM, native and native --release. Built dht_rpc_adapter.main in a disposable workspace. node interop/dht/rpc/verify.mjs ADAPTER passed 400 comparisons with the locked IO and peer implementations using in-memory sockets, no DHT traffic. Covers all 32 request and response flags, bounds, truncations, ID mismatches, rotated and invalid tokens and error 2 responses. Reserved flags and trailing data are explicitly rejected in Blood. Ready for integration.

**2026-12-24T10:42:30Z**

Published 06ebe96e0081fed76a9ae3633e46e90a43b36591 on lispmeister/dht-rpc. Integrated adapter passed all 400 in-memory comparisons.
