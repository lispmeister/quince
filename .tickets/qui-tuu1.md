---
id: qui-tuu1
status: closed
deps: []
links: []
created: 2026-12-24T15:38:56Z
type: bug
priority: 2
assignee: lispmeister
---
# Decode URL-encoded event subscriptions

Standard clients encode the comma between SSE event names. An encoded filter silently lost matching events.

## Acceptance Criteria

Decode and validate the event filter and cover duplicate, malformed and encoded subscriptions.


## Notes

**2026-12-24T15:41:21Z**

Decoded event subscriptions now work with JS URLSearchParams and Python urlencode. 16 VM agent checks, 9 release agent scenarios and 4 workflows passed. Replaced an unfiltered event order assertion from macOS job 159538866376.
