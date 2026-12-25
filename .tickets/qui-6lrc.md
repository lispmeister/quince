---
id: qui-6lrc
status: closed
deps: []
links: []
created: 2026-12-25T06:41:03Z
type: bug
priority: 2
assignee: lispmeister
---
# Index SMTP parent IDs and preserve typed body metadata

Resolve B06 and B09 in MIME parsing, search and reply inheritance.

## Acceptance Criteria

Handle multiple, commented and folded IDs, cached results and both attachment formats.


## Notes

**2026-12-25T07:17:02Z**

Blood unit and socket tests covered multiple commented and folded parent IDs, warm thread and direct parent searches, inherited reply references and typed body metadata under inline and separate file wrappers.
