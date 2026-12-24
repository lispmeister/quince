---
id: qui-p9ja
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 2
assignee: lispmeister
---
# J03 Parse only the first MIME header section in archived inbox

Resolve J03 from qui-1vmv in docs/code-review-71aa396.md. Parse only the first MIME header section in archived inbox.

## Acceptance Criteria

Body lines cannot supply absent headers. Folded headers work.


## Notes

**2026-12-24T20:57:03Z**

Inbox storage now indexes the first header block and unfolds continuations. Real disk-backed inbox tests cover CRLF and LF body impostors, repeated and empty fields, folded subject and references, and retention of original MIME bytes. All 10 tests passed.
