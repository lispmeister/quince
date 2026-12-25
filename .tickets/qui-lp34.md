---
id: qui-lp34
status: closed
deps: []
links: []
created: 2026-12-25T14:32:37Z
type: task
priority: 2
assignee: lispmeister
---
# Document the local router and relay regression rig

Capture the working LAN, relay-host systemd setup, native Blood builds, disposable external VM and relay regression procedure in REGRESSION-TEST-RELAY-SETUP.md. Link the runbook from README and AGENTS.

## Acceptance Criteria

An operator can rebuild the binaries, check or recreate the rig, distinguish direct and relayed tests, and restore the stopped state. Verify commands and links without publishing any keys, current public addresses or credentials.


## Notes

**2026-12-25T14:39:03Z**

Added the router, relay-host service, dual-architecture builds, glibc workaround, VM provisioning, regression trials, prior outcomes and shutdown runbook. Linked it from README and AGENTS. Verified the installed unit byte for byte, the ARM binary checksum, zero grants and sockets, and inactive/disabled status. Locally rebuilt both x86-64 programs from a fresh archive of the tracked Blood files and all ten pinned submodules. Relay pool, 20 MiB private pair and 64 MiB offline suite passed. Checked Bash syntax for 21 blocks, local links and synthetic client configuration. Removed temporary build and accounts. No new public tests or infrastructure changes.
