---
id: qui-t6fc
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 2
assignee: lispmeister
---
# N03 End retries for cancelled sender snapshots

Resolve N03 from qui-1vmv in docs/code-review-71aa396.md. End retries for cancelled sender snapshots.

## Acceptance Criteria

Cancellation before or after delivery terminates automatic pulls without discarding mail. Busy senders remain retryable.


## Notes

**2026-12-24T20:58:28Z**

Return an authenticated cancellation separately from a busy lease. The receiver retires the pull, preserves mail and any published file, and reports senderCancelled. Tests pass before and after mail delivery and during an active pull.
