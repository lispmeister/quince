---
id: qui-d2kz
status: closed
deps: []
links: []
created: 2026-12-24T10:59:51Z
type: task
priority: 1
assignee: lispmeister
---
# M9 — Drive SMTP over a bounded encrypted duplex stream

Bridge the native SMTP client and server to an authenticated HyperDHT DirectClient with bounded I/O, backpressure, end-of-stream checks and an explicit durable storage gate.

## Acceptance Criteria

Demonstrate enqueue and durable delivery of records larger than the UDX send queue, whitelist rejection, malformed mail rejection and absolute timeouts. Never send a success response before the incoming store succeeds.


## Notes

**2026-12-24T11:06:47Z**

Implemented quince_delivery send and receive over authenticated HyperDHT DirectClient. Queue DATA as 16 KiB records, retain backpressured bytes, check absolute deadlines and authenticated EOF, and wait for FIN exchange. Whitelist lookup and recheck use the authenticated peer key. The server acknowledges success only after quince_store.incoming confirms a durable save or exact duplicate. Verified in isolated workspace with blood build delivery_probe.main, blood check, blood lint and node interop/delivery/verify.mjs /path/to/probe. All 6 checks passed on 10 consecutive runs using separate native processes and real private stores. Tests include 1 MiB delivery, duplicate, conflicting ID, malformed local and remote DATA, early EOF, denied peer and expired deadlines. Additional isolated 9 MiB body and 700000 dot-leading lines both passed. Awaiting parent CLI integration.

**2026-12-24T11:10:13Z**

Integrated release build passed direct SMTP, revocation and retries, relay fallback and the isolated two-gateway mail test. The six delivery probes passed locally.
