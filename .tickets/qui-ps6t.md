---
id: qui-ps6t
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 3
assignee: lispmeister
---
# N14 Explain unsuccessful delivery attempts in queue status

Resolve N14 from qui-1vmv in docs/code-review-71aa396.md. Explain unsuccessful delivery attempts in queue status.

## Acceptance Criteria

After failed delivery and restart, users get an accurate reason and retry scheduling still works.


## Notes

**2026-12-24T20:58:28Z**

Persist the last failure category in the high byte of the attempt word. Keep the 80-byte prefix and original MIME. A timeout survived process restart, explicit retry cleared it and a rejected connection recorded the second failure.
