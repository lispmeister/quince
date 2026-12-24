---
id: qui-oiv8
status: closed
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

**2026-12-24T12:20:06Z**

The 3aee6a6 build passed on both platforms in https://github.com/lispmeister/quince/actions/runs/51581374589. Updated smoke coverage at fc37c00 to include discovery and supervised delivery by key. Added the missing mail guide, pointed development references at the build commit and verified local guide links. The updated Linux package installed and passed both delivery modes with a JavaScript-free PATH.

**2026-12-24T12:23:44Z**

Clean recursive Linux x86-64 checkout of fc37c00 verified all ten Git pins. Blood 0.0.22 passed 248/248 tests on both native and VM, check, lint and all eight interoperability runners. Passed the CLI, configured service, discovery and agent tests, all five namespace scenarios, installation integrity and private delivery. A separate offline trial with the installed binary started three accounts simultaneously with 12 pending messages. All queues drained, each inbox and sent directory held four messages and identities persisted. The original TypeScript reference suite passed 429/429 on Node 26.15.1 in an isolated network namespace.

**2026-12-24T12:27:51Z**

Both native jobs passed for fc37c00 at https://github.com/lispmeister/quince/actions/runs/51583337890 including installation, corruption refusal and JavaScript-free direct and supervised mail. Linux hosted namespaces were unavailable. The local lab passed on a fresh checkout. The final packaging change includes the mail guide and adds local link checks to smoke verification. Builds retain CI artifacts only. No release published.
