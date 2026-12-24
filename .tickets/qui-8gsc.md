---
id: qui-8gsc
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 1
assignee: lispmeister
---
# T01 Isolate the archived shell harness

Resolve T01 from qui-1vmv in docs/code-review-71aa396.md. Isolate the archived shell harness.

## Acceptance Criteria

Use private temporary paths, dynamic ports and tracked children only. Prove cleanup leaves unrelated processes untouched.


## Notes

**2026-12-24T20:57:24Z**

Private mktemp workspace, port zero TCP listeners, loopback HyperDHT testnet and tracked live Bash children replace shared directories and port-directed cleanup. Also fixed 74 temporary media directories leaked by the HTTP fixtures. New cleanup test covers stale PID files. In an isolated network namespace with unrelated listeners occupying all six old ports, the full harness passed 37/37, every listener remained reachable and the temporary parent directory was empty. TypeScript check, build, shell syntax and npm test (444/444, 103 suites) passed.
