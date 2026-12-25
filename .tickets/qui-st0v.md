---
id: qui-st0v
status: closed
deps: []
links: []
created: 2026-12-25T06:41:03Z
type: task
priority: 1
assignee: lispmeister
---
# Retire the JS client, npm, OpenClaw and reference harnesses

Remove legacy code behind T01–T03, J01–J15 and G01–G02. Remove obsolete package and CI paths, embedded scripts and references from live docs.

## Acceptance Criteria

No tracked JavaScript or npm entry points in Quince. Pinned upstream ports remain buildable without installing reference dependencies.


## Notes

**2026-12-25T07:17:02Z**

Removed the Quince JS/TS client, npm manifests and workflow, OpenClaw installer, legacy test drivers and embedded plan scripts. Git tracks no JS, TS, Python or npm entry points here. Pinned upstream repositories retain their own reference sources. A recursive checkout built without them being installed or run.
