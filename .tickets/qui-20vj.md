---
id: qui-20vj
status: closed
deps: [qui-97de]
links: []
created: 2026-12-24T10:28:05Z
type: task
priority: 1
assignee: lispmeister
---
# M4 — Port UDX packet and selective acknowledgement encoding

Port the libudx UDP wire header, flags and SACK extension in a reusable Blood library. Use only loopback and local reference peers.

## Acceptance Criteria

Compare native encodings and decoding with the pinned libudx or locked udx-native reference in both directions. Check truncation, sequence wrap and bad offsets, plus VM, native, check and lint. Document the API for reliable stream work.


## Notes

**2026-12-24T10:33:44Z**

Blood libudx 88e74be on upstream 25b063b9 implements the v1 header, flags, padding, SACK, wrap helpers and BLOOD.md API notes. In a clean two-member workspace all 7 codec tests pass on VM and native, check/lint clean. Built udx_packets.main and ran node interop/udx/packets/verify.mjs against lockfile udx-native 1.19.2 on IPv4 loopback. Native bytes match Blood decoding and re-encoding for messages, ACK, four SACK states across sequence wrap and DATA. Blood-generated messages, out-of-order DATA, padding and cumulative ACK reached the native peer. Malformed tests target only Blood.

**2026-12-24T10:38:47Z**

Published e5f38df on lispmeister/libudx from pinned 25b063b. Integrated packet adapter passed the locked addon loopback test across sequence wrap and seven tests passed under both engines.
