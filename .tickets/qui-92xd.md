---
id: qui-92xd
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 2
assignee: lispmeister
---
# N06 Consult current grants during direct and relay acceptance

Resolve N06 from qui-1vmv in docs/code-review-71aa396.md. Consult current grants during direct and relay acceptance.

## Acceptance Criteria

Newly granted peers can connect on first attempt and revoked peers cannot start fresh sessions.


## Notes

**2026-12-24T20:52:24Z**

Reproduced status 75 on the first direct flush after a grant and an authenticated relay rejection on the pre-fix executable. Direct, announced, supervised and both relay control paths now check the authenticated key against current grants. Preserved contact-store validation before waiting. The native CLI suite passes 6 cases, including post-readiness grants and revocations, plus 2 discovery and 5 service cases.
