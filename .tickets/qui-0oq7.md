---
id: qui-0oq7
status: closed
deps: [qui-9tuc]
links: []
created: 2026-12-24T15:19:07Z
type: task
priority: 2
assignee: lispmeister
---
# M11 · Document the native transfer workflow and recovery

Explain the tested attachment workflow, limits, controls and fallback, then include it in native packages.

## Acceptance Criteria

An installed user can follow local CLI, SMTP and HTTP steps, recover an interrupted file, check verification and understand failures.


## Notes

**2026-12-24T15:19:56Z**

Documented the tested CLI, HTTP and SMTP selections, transfer states, grant restoration, cancellation, retained-file quotas and MIME fallback. Package and smoke scripts include the new guide. M14 rechecks the final archive links.
