---
id: qui-oiv8
status: in_progress
deps: []
links: []
created: 2026-12-24T11:41:08Z
type: task
priority: 1
assignee: lispmeister
---
# Release — Package and verify native Quince on Linux and macOS

Replace the legacy JavaScript tag packaging path for the native branch with portable native release builds, manifests and checksums. Verify the isolated mail and network stack and latest stable Blood policy.

## Acceptance Criteria

Automated clean binary builds for Linux x86-64 and macOS ARM64. Install and smoke test without a JS runtime. Preserve upstream JS as development references. No release publication in this work.


## Notes

**2026-12-24T11:59:34Z**

Implemented release/package.sh and release/smoke.sh, native install.sh and release docs. Removed only the JavaScript tag release job and tag trigger in ci.yml. The package checks target architecture and records source, actual submodule and index pins, toolchain, binary and standard library hashes. It carries Quince, submodule and companion LICENSE-* files, notices and Blood third-party licenses. Blood 0.0.22 built quince.main --release from an isolated current checkout snapshot on Linux x86-64. Two package runs were byte-identical. Both smoke runs (including paths with spaces) installed with JS absent from PATH, rejected corruption, preserved test identities across restart and delivered signed loopback mail between two processes. Independent pin mismatch and wrong platform failed as expected. macOS ARM64 still requires CI. No release published or tags created. Parent owns Blood workflow integration.
