---
id: qui-ttrj
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 2
assignee: lispmeister
---
# J02 Frame archived HTTP bodies in bytes

Resolve J02 from qui-1vmv in docs/code-review-71aa396.md. Frame archived HTTP bodies in bytes.

## Acceptance Criteria

A split UTF-8 character reaches the send callback unchanged.


## Notes

**2026-12-24T20:57:03Z**

HTTP framing accumulates bytes and decodes each body after receiving exactly Content-Length. Tests against the compiled server inject byte-by-byte socket events for café and a four-byte character, trailing bytes, a split header terminator and invalid lengths. All passed.
