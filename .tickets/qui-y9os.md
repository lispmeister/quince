---
id: qui-y9os
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 3
assignee: lispmeister
---
# N11 Detect abandoned incoming fetch sessions

Resolve N11 from qui-1vmv in docs/code-review-71aa396.md. Detect abandoned incoming fetch sessions.

## Acceptance Criteria

A killed recipient displays interrupted with verified bytes preserved before retry.


## Notes

**2026-12-24T20:58:28Z**

Lease each active transfer on the receiving side too. The 1 GiB restart test observed interrupted on the receiver before revocation, with 359137280 verified bytes retained.
