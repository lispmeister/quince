---
id: qui-14wr
status: closed
deps: []
links: []
created: 2026-12-24T15:38:40Z
type: bug
priority: 1
assignee: lispmeister
---
# Respect continued MIME filenames during search and attachment parsing

RFC 2231 numbered parameters from a real SMTP client caused a named inline part to appear in body search.

## Acceptance Criteria

Decode joined filenames, exclude named parts even if malformed, invalidate old caches, test real client behavior.


## Notes

**2026-12-24T15:41:28Z**

Reproduced with two native accounts and a standard Python SMTP client. The fixed release preserved the original POP3 bytes and decoded the continued Unicode filename. Search excluded attachment contents and replaced a real stale 0548373 I1 cache with I2. Blood 0.0.22 check, lint, 33 mail tests on each engine, eight Node agent scenarios and both Python workflows passed.
