---
id: qui-ien1
status: closed
deps: [qui-97de]
links: []
created: 2026-12-24T10:31:40Z
type: task
priority: 1
assignee: lispmeister
---
# M4 — Implement reliable UDX stream state and flow control

Use the libudx packet codec to add ordered reassembly, ACK and SACK, retransmission, timers, congestion control, backpressure, end and destroy handling for streams in Blood.

## Acceptance Criteria

Exercise deterministic loss, retransmission, reorder, duplicates, receive and send windows, wrap and shutdown. Test VM and native. Expose a socket-independent API for a real loopback driver and document limits.


## Notes

**2026-12-24T10:40:23Z**

Implemented reliable socket-independent streams in Blood on libudx packet commit 88e74be. See fork BLOOD.md for the tick, poll, receive, read, write, end and destroy API. Send and receive each cap logical buffered payload at 256 KiB. Reordering is limited to 256 packets with room reserved for the missing head. Nine deterministic stream tests cover wrap, duplicate, reordered FIN, SACK fast recovery, ACK loss, congestion response, timeout/reset, zero-window probes, bounded buffers, invalid ACK/SACK and graceful shutdown. The implementation uses AIMD and a 1200-byte IPv6 path, without upstream BBR, RACK, pacing or MTU discovery. The isolated package passed 16/16 in VM and native. A combined workspace with the UDP transport passed 18/18 in both modes, check and lint, plus both Node verify scripts. Loopback pairs delivered 393247 bytes per direction with loss, reorder and duplication in 43–44 ms per pair. Awaiting parent integration.

**2026-12-24T10:40:48Z**

Published b0eb4d3 on libudx. Integrated tests passed across 18 VM and native cases and all four real UDP pairings. Recovery uses AIMD, SACK and adaptive RTO. Fixed path MTU, no BBR, RACK, pacing or migration yet.
