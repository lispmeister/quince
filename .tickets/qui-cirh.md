---
id: qui-cirh
status: closed
deps: []
links: []
created: 2026-12-24T08:02:00Z
type: task
priority: 2
assignee: lispmeister
---
# Use the latest stable Blood release and upgrade daily

Update Plan 001 and handover, upgrade Blood and matching skill, verify Linux build and test workflow.


## Notes

**2026-12-24T08:03:30Z**

2026-12-24 Linux x86-64. Upgraded 0.0.19 to 0.0.22 (#22a8a91f) via blood update. Matching skill resolves through ~/.blood/default. Temporary package passed VM and native tests, check, lint, build and execution. blood update --check reported current. Verified blood-update.timer and ran its user service successfully. Daily at 06:00 local with persistent catch-up.
