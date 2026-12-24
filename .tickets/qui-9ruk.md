---
id: qui-9ruk
status: closed
deps: []
links: []
created: 2026-12-24T08:43:28Z
type: task
priority: 1
assignee: lispmeister
---
# Wave 2 — Prepare the cross-language uint test driver

Own Node and shell code in interop/compact-encoding/runner. Use a separate JS reference pinned to upstream. Define a contract with the Blood adapter owner.

## Acceptance Criteria

Runner exercises both directions, validates byte lengths and offsets, checks invalid inputs and supports a reproducible one-command run.

## Notes

**2026-12-24T08:46:26Z**

Verified interop/compact-encoding/runner/run.sh in an isolated workspace with Blood 0.0.22, Node v26.15.1 and npm 11.17.0. The fork at 19e08274166755f927a741fcc196efb764d2dbd2 and JS at 3e126b262d07aee3c887668e175291d8ca1b50cb passed 48 upstream groups, 250 assertions, seven reference tests and seven cross-language tests. The adapter matched five vectors byte-for-byte, with identical values and cursors. Both decoders rejected 91 strict prefixes each. A negative control with an empty-output adapter failed as expected.
