---
id: qui-lxoa
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 2
assignee: lispmeister
---
# N09 Retain valid external message references

Resolve N09 from qui-1vmv in docs/code-review-71aa396.md. Retain valid external message references.

## Acceptance Criteria

External dot-atom Message-IDs round trip through SMTP, detail, search and reply without broadening storage IDs.


## Notes

**2026-12-24T20:52:18Z**

Validated dot-atom text independently from local ID labels on both sides of the @. Covered folded headers, dot-atom punctuation, rejected unsafe local labels and end-to-end SMTP, detail, encoded HTTP/CLI search and replies to both ancestors in interop/agent/workflows.py. The new I3 cache version also retires stale parsed references.
