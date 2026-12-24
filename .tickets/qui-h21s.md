---
id: qui-h21s
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 3
assignee: lispmeister
---
# N13 Handle progressing HTTP submissions across the idle deadline

Resolve N13 from qui-1vmv in docs/code-review-71aa396.md. Handle progressing HTTP submissions across the idle deadline.

## Acceptance Criteria

Account for progress, keep connection limits bounded and document the behavior with tests.


## Notes

**2026-12-24T20:52:18Z**

Successful HTTP reads refresh the 15-second idle timer. A separate two-minute deadline bounds request receipt and excludes responses and SSE. Blood tests cover both limits. A real 160 kB upload progressed across 16 seconds and queued once while a simultaneous stalled client was disconnected. Documented in agent/README.md.
