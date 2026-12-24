---
id: qui-og7o
status: closed
deps: [qui-97de]
links: []
created: 2026-12-24T10:31:56Z
type: task
priority: 1
assignee: lispmeister
---
# M4 — Exercise reliable UDP streams with libudx on loopback

Connect libudx Blood stream state to real UDP sockets. Build a reusable Blood UDP driver and JS interoperability runner for the locked udx-native package.

## Acceptance Criteria

Demonstrate bidirectional JS and Blood streams, Blood peer pairs and JS controls, with deterministic loss, reordering, backpressure and graceful close. Reject oversized input, bound waits, verify native and VM code, and measure results on loopback.


## Notes

**2026-12-24T10:38:59Z**

Implemented a nonblocking, single-peer UDP driver in the libudx fork and a loopback adapter in interop/udx/streams. Verified on Linux with blood build udx_streams.main -o adapter, blood test --engine native and --engine vm (17/17 each including packet and stream tests), blood check and blood lint. Live sockets run in native code while VM tests exercise pure packet, stream and transport filtering logic. node interop/udx/streams/verify.mjs /path/to/adapter passed 5/5 with locked udx-native 1.19.2. Each side sent 393247 bytes through a loopback proxy that dropped the first DATA, reordered two packets and duplicated one. All four pairs recovered with exact SHA-256, blocked writes and graceful EOF. Example pair timings were 44 ms JS to JS, 44/38 ms mixed and 40 ms Blood to Blood. Invalid IDs, port and oversized transfers fail before binding. Awaiting parent integration.

**2026-12-24T10:40:48Z**

Published d1482ba on libudx. All six loopback tests passed with the merged port and udx-native 1.19.2, including both mixed directions. The wrapper drives one stream per configured peer on a nonblocking socket.
