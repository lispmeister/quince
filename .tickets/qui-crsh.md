---
id: qui-crsh
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 2
assignee: lispmeister
---
# N07 Recover a lost routed discovery handshake reply

Resolve N07 from qui-1vmv in docs/code-review-71aa396.md. Recover a lost routed discovery handshake reply.

## Acceptance Criteria

Identical retries through the maintained rendezvous recover a single lost reply in one delivery attempt with a focused test.


## Notes

**2026-12-24T20:52:24Z**

Reproduced the timeout using a real isolated HyperDHT 6.29.0 seed that drops one FROM_SERVER. HyperDHT blood-port 1072afff6dcf84906839b7ffadd1088703f3b1c1 retains the accepted encrypted reply for at most two retries during the first second, until an authenticated probe arrives. The focused case observes exactly two matching requests and replies, ignores a changed transaction and client endpoint, completes one stream and withdraws. All 21 maintained, 8 direct and 5 server interop tests passed. All 38 HyperDHT tests passed in both VM and native modes. Workspace check and lint passed.
