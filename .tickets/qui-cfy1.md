---
id: qui-cfy1
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 2
assignee: lispmeister
---
# N10 Cover escape-heavy messages during index rebuild

Resolve N10 from qui-1vmv in docs/code-review-71aa396.md. Cover escape-heavy messages during index rebuild.

## Acceptance Criteria

A mixed inbox with large tab-separated text rebuilds and warm search reuses the cache.


## Notes

**2026-12-24T20:52:18Z**

I3 cache entries use bind.Pack to store decoded UTF-8 directly with a 41 MiB cap covering conversion and metadata. Verified SMTP delivery of 53,300 tab-separated lines alongside ordinary mail, successful reindex and unchanged index inode after HTTP and CLI searches. Existing Node index recovery tests pass.
