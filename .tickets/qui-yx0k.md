---
id: qui-yx0k
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 2
assignee: lispmeister
---
# J01 Rearm archived queue across reload and delivery

Resolve J01 from qui-1vmv in docs/code-review-71aa396.md. Rearm archived queue across reload and delivery.

## Acceptance Criteria

Exercise real queue reload, timer rescheduling and in-flight exclusion.


## Notes

**2026-12-24T20:57:03Z**

Restored pending timers from disk, including jobs overdue before the transport listener attaches. Dispatch excludes active attempts during timer and peer-triggered retries. Completion, expiry and retry reschedule remaining jobs. The compiled MessageQueue suite passed all 31 tests using isolated disk state and controlled timers.
