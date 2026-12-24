---
id: qui-zdy8
status: closed
deps: [qui-0qf3]
links: []
created: 2026-12-24T14:54:09Z
type: task
priority: 1
assignee: lispmeister
---
# M13 · Exchange authenticated capabilities and presence

Negotiate peer updates and introductions on separate sessions, expire stale status and notify clients.

## Acceptance Criteria

Demonstrate privacy, status transitions, unknown expiry and three-account introductions.


## Notes

**2026-12-24T15:09:30Z**

Trust and transport can proceed in parallel now that the public interfaces for signed requests and peer inspection are agreed. M14 still depends on both.

**2026-12-24T15:23:20Z**

Implemented QPEER/1 for authenticated capability, status and introduction exchanges. Local status defaults to off, changes are pushed with 30-second periodic refresh while enabled and expire after 90 seconds of inactivity. Verified with the live three-account peering fixture, introduction hardening suite, directory outage, SMTP/POP3 and queue workflows, service and agent tests. Check, lint, both focused engines and CLI help succeeded.

**2026-12-24T15:31:34Z**

Corrected the stale help expectation on both CI platforms. The native binary prints usage without writing account state. The local app suite passes 5/5.
