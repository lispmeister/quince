---
id: qui-i8c0
status: closed
deps: []
links: []
created: 2026-12-24T12:56:02Z
type: bug
priority: 2
assignee: lispmeister
---
# Drain live relay data before resetting control streams

Review qui-a53p, finding 17 at 44303ab. blind-relay 06bf399 live.blood:96–108

Delay the second final data acknowledgment by 25 ms on its relay-to-client hop in the native mixed fixture. The relay reported success but one client reported disconnection on seven of seven trials. The undelayed control passed. forward.blood:54–60 treats forwarding as completion. The immediate control reset can overtake data and fail the peer in hyperdht ffe1426 relay.blood:63–65. Allow a bounded drain before tearing down the control.

## Acceptance Criteria

Deliver final ACKs despite reordering. Keep cleanup bounded. Add a delayed ACK regression.


## Notes

**2026-12-24T13:08:33Z**

After forwarding both FIN acknowledgments, drain controls until peers close or 200 ms elapse, capped at the original deadline. The 25 ms delayed final ACK proxy reproduced client exit 13 on baseline. It passed 30 consecutive runs after the change. A second case suppresses client DESTROY packets and verifies bounded relay completion. Mixed suite passed 16/16.
