---
id: qui-kakn
status: closed
deps: []
links: []
created: 2026-12-24T12:56:01Z
type: bug
priority: 2
assignee: lispmeister
---
# Replay a lost direct handshake response during socket handoff

Review qui-a53p, finding 06 at 44303ab. hyperdht ffe1426 direct_server.blood:125–135

Drop only the first direct handshake response between native loopback delivery probes. The client sends three requests (direct_client.blood: 102–106). The server replies once, switches to UDX and misses both retries. Both peers time out. The control completes in one exchange. This was noted in qui-h0qy. Retain a bounded replay of the exact reply for identical retries from the original endpoint during handoff.

## Acceptance Criteria

Recover when the first reply is dropped. Limit replays by time, exact source and exact original request.


## Notes

**2026-12-24T13:08:33Z**

Added a one-second direct reply cache at UDX adoption. Match exact request bytes and the observed endpoint, stop at two retries or the first accepted UDX packet. Baseline lost-reply loopback failed with client exit 3. Fixed direct server suite passed 5/5, including changed bytes and alternate source. The mixed relay also recovers from two consecutive dropped handshake replies while waiting for its partner.

**2026-12-24T13:09:34Z**

Final verification in an isolated copy with neighboring route changes: Blood VM and native each passed 74/74 across libudx, hyperdht and blind_relay. Native interop adapters passed direct 8/8, server 5/5, separate relay handoff 2/2 and mixed relay 18/18. blood check and blood lint passed.
