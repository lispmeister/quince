---
id: qui-jaj9
status: closed
deps: []
links: []
created: 2026-12-24T11:41:07Z
type: task
priority: 1
assignee: lispmeister
---
# P1 — Multiplex UDX streams and adapt to changing network conditions

Extend libudx transport to share a UDP socket, add pacing, congestion and loss recovery including BBR and RACK behavior, MTU discovery and validated path migration. Preserve existing wire APIs.

## Acceptance Criteria

Test multiple simultaneous streams, bounded flow, changing loss and delay, MTU, recovery and migration. Exercise upstream peers on loopback with both engines and document actual parity or limits.


## Notes

**2026-12-24T11:54:35Z**

Isolated libudx clone preserves C sources. Added paired relay helpers, 64-slot fair multiplexing, BBR packet-round rate estimation and four phases, token pacing, multi-hole RACK, 1200–1500-byte MTU probes and validated address migration on drained streams. blood test libudx --engine vm and --engine native both 27/27 including replay of real udx-native frames, blood check and blood lint clean. Native udx_advanced.main passed node interop/udx/advanced/verify.mjs 30 consecutive runs with simultaneous 786432 bytes each way on each stream, dropped DATA, varying delays and an actual JS changeRemote to a larger-MTU path. Existing 5 UDX loopback controls and 6 encrypted delivery checks passed. Live network I/O runs in native code. Documented differences from C in BLOOD.md including deterministic BBR gains, own loss-window reduction, no tail-loss probes or ACK aggregation compensation, and application echo for same-family migrations. Ready for integration.

**2026-12-24T12:01:03Z**

Integrated c45c02d and ran the UDX drivers including multiplexing, path migration and impairment. All passed, plus 65 integrated transport and relay checks on each engine.
