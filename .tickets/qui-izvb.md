---
id: qui-izvb
status: closed
deps: [qui-97de]
links: []
created: 2026-12-24T10:37:21Z
type: task
priority: 1
assignee: lispmeister
---
# M4 — Register the libudx port and loopback runner

Pin the libudx history from the locked udx-native release. Add packet and stream adapters to the workspace and CI.

## Acceptance Criteria

Verify pin, package loading and native and JavaScript loopback commands. Preserve upstream sources and tests.


## Notes

**2026-12-24T10:40:48Z**

Registered libudx from 25b063b, preserving C history, and added interop/udx/run.sh and GitHub Actions step. All 18 port tests passed on VM and native plus check, lint, adapter builds and the two loopback suites.
