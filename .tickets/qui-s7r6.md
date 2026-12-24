---
id: qui-s7r6
status: closed
deps: []
links: []
created: 2026-12-24T15:39:37Z
type: bug
priority: 2
assignee: lispmeister
---
# Stop the restarted review fixture before deleting its account

While verifying qui-dm02, the real review workflow failed with ENOTEMPTY during Bob's account teardown. The replacement agent is registered after the cleanup hook and can recreate account files.

## Acceptance Criteria

Stop the current agent before removing the review workflow account and verify the full agent suite.


## Notes

**2026-12-24T15:40:44Z**

Stopped both current service handles in the cleanup hook. Full interop/agent/verify.mjs run passed 9 of 9 including the typed PR workflow.
