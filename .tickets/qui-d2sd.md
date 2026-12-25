---
id: qui-d2sd
status: closed
deps: []
links: []
created: 2026-12-25T06:41:03Z
type: task
priority: 1
assignee: lispmeister
---
# Native Blood end-to-end testing and CI

Replace external application test drivers with compiled Blood and exercise real binaries on an isolated network.

## Acceptance Criteria

Build and run native tests for mail, client protocols, policy, transfers, restart, and regressions. Run on both CI targets with no Node or Python tests.


## Notes

**2026-12-25T06:50:52Z**

Keep compatibility with public HyperDHT. Check read-only bootstrap operations using Quince public settings separately from the isolated application suite. No project-operated DHT requirement.

**2026-12-25T07:17:02Z**

Added the compiled quince_e2e driver to both CI targets. Linux x86-64 passed 1 GiB restart and byte verification, including mail both ways before completion. Linux ARM64 passed the 64 MiB suite on a second host. The isolated Linux NAT lab passed direct and fallback cases and 256 MiB relay-to-direct resumption. macOS remains a CI check. No JS or Python application test drivers remain.
