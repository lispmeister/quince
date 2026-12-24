---
id: qui-vg31
status: closed
deps: []
links: []
created: 2026-12-24T08:05:16Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Register the Compact Encoding fork and submodule

Integration owner controls .gitmodules and deps/compact-encoding pins. Verify holepunchto/compact-encoding v2.19.0 at 3e126b262d07aee3c887668e175291d8ca1b50cb. Create or resume lispmeister/compact-encoding blood-port per Plan 001 §7.

## Acceptance Criteria

Preserve upstream history and tests. Verify the pushed revision is available in a clean recursive clone and record both commits.

## Notes

**2026-12-24T08:08:24Z**

Verified that upstream annotated tag v2.19.0 (ed88c07cced39944b8824318321b839a2a03e374) resolves to 3e126b262d07aee3c887668e175291d8ca1b50cb. Created lispmeister/compact-encoding as a GitHub fork of holepunchto/compact-encoding. Its blood-port branch starts directly at that commit, including LICENSE, NOTICE and test.js.

**2026-12-24T08:08:56Z**

Fresh GitHub clone with git clone --recurse-submodules -b blood-rewrite https://github.com/lispmeister/quince.git verified Quince f285ca8d6b4dbf83f87956a56b55b1234bdb1a63 and clean gitlink deps/compact-encoding at 3e126b262d07aee3c887668e175291d8ca1b50cb. Its index.js and test.js matched the locked npm package byte-for-byte. In that submodule, npm install --ignore-scripts --no-save --package-lock=false --no-audit --no-fund b4a@1.7.5 followed by npm test passed formatting, all 48 groups and 250 assertions on Node v26.15.1.
