---
id: qui-2vg5
status: in_progress
deps: []
links: []
created: 2026-12-24T11:41:07Z
type: task
priority: 1
assignee: lispmeister
---
# P2 — Interoperate with JavaScript blind relays and multiplex control channels

Complete the Protomux and blind-relay wire path. Support concurrent channels, authenticated control and running encrypted UDX through the pinned JS blind relay in both client and relay roles. Provide a stream API for automatic fallback.

## Acceptance Criteria

Test interleaved channels, flow control, JS relay with native endpoints, JS clients with native relay, endpoint checks, failures and cleanup. Integrate with automatic route negotiation.


## Notes

**2026-12-24T11:53:36Z**

Ready for route integration. Added bounded Protomux multiplexing and JS-compatible negotiate, relay_open, serve_live and serve_pair, preserving native handoff. Fork commits 0c086e5 protomux, d8d4152 hyperdht, 51a1168 blind-relay. Requires libudx transport_pump_dual, transport_pump_tap and transport_send. In an isolated workspace, blood check and lint clean, 38 tests passed each VM/native, previous 40 pairing checks and 2 live checks passed. New interop/relay/mixed/verify.mjs passed all nine cases on both debug and release builds. JS and native endpoints exchanged 393,228 verified bytes per direction over each relay with shared UDP control and data. Coverage includes unpair, endpoint filtering, mismatch and interleaving. Native relay handles one pair per invocation using a listener per client. Mixed driver passes IK flights over pipes for deterministic tests, automatic route negotiation covered separately.

**2026-12-24T12:01:03Z**

Integrated protomux 0cba094, hyperdht 957f752 and blind-relay 06bf399. Mixed nine-case suite passed. In the full daemon both blocked and random mappings triggered live encrypted native fallback without a prearranged token.
