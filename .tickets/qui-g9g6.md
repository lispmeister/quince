---
id: qui-g9g6
status: closed
deps: []
links: []
created: 2026-12-25T06:41:03Z
type: task
priority: 1
assignee: lispmeister
---
# Safe example accounts and staged native installation

Resolve D01, D02 and installer compatibility risk in the review at dfe4a5a.

## Acceptance Criteria

Examples keep secrets out of Git and preserve usernames. Reject a binary that cannot start before replacing any installed command.


## Notes

**2026-12-25T07:17:02Z**

Tested both example account roots in a temporary Git repository. The usernames remained alice and bob and no account file was visible in git status. Native package smoke passed, including digest failure, a valid digest for an unlaunchable executable and preservation of the installed binary.
