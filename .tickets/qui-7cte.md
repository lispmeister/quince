---
id: qui-7cte
status: closed
deps: []
links: []
created: 2026-12-24T12:56:02Z
type: bug
priority: 3
assignee: lispmeister
---
# Resolve temporary test directories before opening accounts

Review qui-a53p, finding 20 at 44303ab. 44303ab interop/app/verify.mjs:43–49

Set TMPDIR to a symlink to a temporary directory. Four of five app cases failed during identity initialization. All five passed with the canonical path to that same directory. The store intentionally refuses symlink components. Resolve the test directory in fixture setup as the hosted workflow does, retaining the production path checks.

## Acceptance Criteria

Pass the app, agent and storage harnesses with a symlinked TMPDIR. Keep store path checks intact.


## Notes

**2026-12-24T12:59:40Z**

Canonicalized temporary roots in the six Node fixture files plus both Python NAT account paths. Kept all production path and permission enforcement. With TMPDIR set to a symlink to a private directory on Linux, Node 26.15.1 and Blood 0.0.22 passed app 5/5, discovery 2/2, service 3/3, agent 2/2, delivery 6/6 and 109 storage checks, including rejection of account path symlinks. The namespace lab was not part of this fixture run.

**2026-12-24T13:12:22Z**

Repeated with symlinked TMPDIR on the integrated Linux build. App 5, discovery 2, service 5, agent 5, JS peer 5, mail 6, storage 113 and native delivery 7 passed. The isolated namespace lab also passed all five automated routes with a canonical temporary directory.
