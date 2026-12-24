---
id: qui-vg31
status: in_progress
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
