---
id: qui-9p8m
status: closed
deps: []
links: []
created: 2026-12-25T06:41:03Z
type: bug
priority: 2
assignee: lispmeister
---
# Publish complete peer change events and accept revocation filters

Resolve B07 and B08.

## Acceptance Criteria

Allow peer.revoked subscriptions and replay. Publish alias and delegation changes for allowed peers.


## Notes

**2026-12-25T07:17:02Z**

HTTP filters now include peer.revoked. The authenticated Blood SSE test observed alias and delegation changes, live revocation and filtered replay from the previous event ID.
