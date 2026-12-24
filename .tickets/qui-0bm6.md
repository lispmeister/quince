---
id: qui-0bm6
status: in_progress
deps: []
links: []
created: 2026-12-24T11:08:17Z
type: task
priority: 1
assignee: lispmeister
---
# Verify the native mail application on Linux and macOS

Install the latest stable Blood toolchain for both Plan 001 target platforms in CI, sharing submodule pinning and workspace checks. Exercise the compiled application.

## Acceptance Criteria

Run CI on Linux x86-64 and macOS ARM64. Check native builds and isolated mail and agent tests. Document any platform limits along with clean-checkout reproduction.


## Notes

**2026-12-24T11:10:13Z**

Extended workflow to latest stable linux-x86_64 and macos-arm64 releases. Linux local 207 tests on each engine, check, lint, release build and agent, mail, discovery, relay and namespace checks passed. Awaiting clean checkout and CI evidence.

**2026-12-24T11:14:18Z**

A fresh recursive checkout of 36af8e3 on Linux x86-64 verified all ten pins on their blood-port branches, 207 tests on both engines, check, lint, all reference drivers, release CLI and agent integration and the two-network SMTP test. The worktree remained clean.
