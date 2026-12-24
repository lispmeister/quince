---
id: qui-22nc
status: closed
deps: []
links: []
created: 2026-12-24T12:06:32Z
type: task
priority: 1
assignee: lispmeister
---
# P2 — Run a private rendezvous network entirely in Blood

Complete private DHT bootstrapping with a native rendezvous service for signed registrations, forwarded handshakes and encrypted holepunch rounds. Avoid any requirement for JavaScript infrastructure on an isolated network.

## Acceptance Criteria

Authorized native accounts can discover and deliver by key through the native seed. Check request limits, registration expiry, denial, withdrawal, mixed JS and native operation. No public traffic during verification.


## Notes

**2026-12-24T12:17:45Z**

Published hyperdht/blood-port ffe1426 and integrated the bootstrap command. Signed contact-filtered registration, expiry, withdrawal, request limits and routing passed 38 HyperDHT tests on each Blood 0.0.22 engine. The maintained driver passed all 18 cases including stock HyperDHT 6.29.0 peers in each role on JS and native seeds. All three release service cases passed, including denial, live authorization and JS lookup before and after withdrawal. The isolated Linux NAT lab passed both direct and relayed mail with a native bootstrap node. The seed serves a private IPv4 network and retains bounded state in memory.
