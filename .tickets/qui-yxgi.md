---
id: qui-yxgi
status: closed
deps: []
links: []
created: 2026-12-24T12:56:01Z
type: bug
priority: 2
assignee: lispmeister
---
# Cancel abandoned relay pairs and service both control sockets

Review qui-a53p, finding 08 at 44303ab. blind-relay 06bf399 control.blood:17–42

Close a JS control with socket.end() while a PAIR is pending. The native mixed fixture waited its full eight seconds. UNPAIR disconnected in 43 ms. The loop checks full close and misses remote EOF. Also, forward.blood:119–122 blocks on the second accept without servicing the first control, so an early disconnect also consumes the deadline. The single active pair can occupy relay-serve for 60 seconds. Poll both legs during setup and cancel abandoned live pairs promptly. Keep the explicit handoff mode separate.

## Acceptance Criteria

Use either connection order. Detect remote EOF while waiting for either partner. Never confirm abandoned pairs.


## Notes

**2026-12-24T13:08:33Z**

Live mode polls bounded accepts on both ports, opens and services whichever control arrives first, and rejects remote EOF during pairing. Separate socket handoff mode remains unchanged. The old mixed binary confirmed both PAIRs after an EOF followed 80 ms later by a matching request. New tests see no confirmations, immediate exit 13 on either port without a partner, and successful reverse-order pairing. Mixed 16/16, separate handoff 2/2 on isolated loopback.
