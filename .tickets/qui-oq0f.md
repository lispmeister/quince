---
id: qui-oq0f
status: closed
deps: []
links: []
created: 2026-12-24T21:10:28Z
type: bug
priority: 2
assignee: lispmeister
---
# C01 size the required transfer regression for macOS storage

CI job 159706338950 timed out before the first 1 GiB checkpoint on macOS. Match the fixture to available disk speed without losing concurrency coverage.

## Acceptance Criteria

Keep mandatory before-completion checks for both mail directions and prove both CI targets pass.


## Notes

**2026-12-24T21:13:02Z**

macOS needed 148.74s for 64 MiB in job 159543519783. Use 64 MiB there, keep Linux at 1024 MiB and require concurrent mail on both. Locally the 1 GiB test delivered at 365690880/463732736 bytes and the negative 64 MiB case correctly rejected a reply observed at completion. Verify the two hosted jobs on push.
