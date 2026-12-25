---
id: qui-xhvp
status: closed
deps: []
links: []
created: 2026-12-25T06:41:03Z
type: bug
priority: 3
assignee: lispmeister
---
# Distinguish unavailable DHT routes from rejected delivery

Resolve B10 when a recipient is absent from the private seed.

## Acceptance Criteria

Report route unavailability separately from an actual refusal. Retry successfully after registration.


## Notes

**2026-12-25T07:17:02Z**

Published lispmeister/hyperdht blood-port at 3a22171e1291457ead663670cd4e5656c4ae3f9d and verified the new gitlink from a recursive checkout. End-to-end tests observed no route to recipient before registration and connection rejected for a one-sided grant. Both jobs were delivered once eligible.
