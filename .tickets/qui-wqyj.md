---
id: qui-wqyj
status: in_progress
deps: [qui-ckuq, qui-2w6f, qui-s3a5, qui-cnxf, qui-d4e0, qui-8w1e]
links: []
created: 2026-12-24T10:17:58Z
type: task
priority: 1
assignee: lispmeister
---
# M2 — Verify crypto compatibility from a clean checkout

Run the locked JS and Blood primitive matrix, include the original applicable tests, and integrate the shared runner into CI.

## Acceptance Criteria

Record source revisions, tool versions, exclusions and verification from a clean recursive clone and passing CI. Keep production security review separate.


## Notes

**2026-12-24T10:29:20Z**

Integrated hypercore-crypto 798140f, noise-curve-ed 4575ef6 and noise-handshake f9c6f5c with CI. Both Blood engines passed 116 tests. Compact Encoding still passes 73 interoperability tests. Five new adapters passed the pinned cryptographic comparisons. Checking the public recursive checkout next.
