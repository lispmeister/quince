---
id: qui-oxzo
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 2
assignee: lispmeister
---
# N08 Keep the private bootstrap alive under transient account contention

Resolve N08 from qui-1vmv in docs/code-review-71aa396.md. Keep the private bootstrap alive under transient account contention.

## Acceptance Criteria

Temporary lock contention pauses service, then recovers without discarding the registry.


## Notes

**2026-12-24T20:52:24Z**

A three-second exclusive account lock caused the original bootstrap to stop answering lookup requests. Contact refresh now retries EAGAIN before servicing further datagrams and retains the bound node. Other read errors still propagate. The native service suite passes all 5 tests, including lookup of the same signed registration after lock release and subsequent withdrawal.
