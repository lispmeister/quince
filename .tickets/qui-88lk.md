---
id: qui-88lk
status: closed
deps: []
links: []
created: 2026-12-24T14:54:09Z
type: task
priority: 1
assignee: lispmeister
---
# M11 · Expose transfers to local clients

Add explicit CLI, SMTP and HTTP staging and selection, transfer controls, SSE, protected streaming downloads and inline fallback.

## Acceptance Criteria

Test authenticated selection, no implicit grants, pending and completed states, controls, media and fallback.


## Notes

**2026-12-24T15:08:11Z**

Implemented CLI --file, --inline, stage and transfers controls, queue --all, scoped 24h one-shot SMTP grants, strict HTTP input fields, transfer.updated SSE and protected single-range media downloads. Temporary queue failure regression and resolution are in BUGS-FOUND-DURING-PORTING.log. Test dependencies copied from concurrent M11 worktrees, including typed quince_store.Selection.

**2026-12-24T15:08:11Z**

Blood 0.0.22, Linux. 12/12 quince_agent tests on VM and native. blood check --all-errors, lint (0), release build and all 7 interop/agent/verify.mjs scenarios passed. Disposable storage adapter + agent confirmed verified downloads for sizes 0, 1, 65536, 262145, 1048579 and 33554432, single byte ranges, 416, 50 early disconnects and rejection of replaced publications. Coordinator covers direct/relay and 1 GiB.
