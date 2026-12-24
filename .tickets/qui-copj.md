---
id: qui-copj
status: closed
deps: [qui-w4rc]
links: []
created: 2026-12-24T10:17:58Z
type: task
priority: 1
assignee: lispmeister
---
# M2 — Register the hypercore-crypto Blood fork

Start blood-port at pinned upstream 3.6.1 and add a flat Quince submodule and workspace package.

## Acceptance Criteria

Preserve upstream history and sources. Verify the pinned JS suite and package resolution and record the fork revision.


## Notes

**2026-12-24T10:20:39Z**

Published lispmeister/hypercore-crypto blood-port at 98a7441e53ba78ae2d47f7911fe527bbf4f4e9d6, based on holepunchto/hypercore-crypto v3.6.1 fb5ce6da30660db7489940b13940757a6e7f7fee. Compared index.js with the Quince lockfile install. All 13 original tests and 28 assertions passed. The new BLAKE2b-256 package test passed on Blood 0.0.22 VM and native. Verified the new submodule in an isolated Quince workspace with blood test, check and lint.
