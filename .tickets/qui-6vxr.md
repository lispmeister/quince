---
id: qui-6vxr
status: closed
deps: []
links: []
created: 2026-12-24T08:43:28Z
type: task
priority: 1
assignee: lispmeister
---
# Wave 2 — Prepare the Linux Blood CI workflow

Own only the new GitHub workflow for blood-rewrite. Test JavaScript reference and current stable Blood on a clean recursive checkout.

## Acceptance Criteria

Workflow is validated, reports the installed Blood version, checks the submodule and calls the Wave 2 runner.

## Notes

**2026-12-24T08:45:52Z**

Added .github/workflows/blood.yml for pushes and pull requests on blood-rewrite. On Linux, actionlint 1.7.12 and bash -n passed. The checkout block passed on a fresh recursive clone and rejected an untracked submodule edit. The installer selected v0.0.22, checked its SHA-256 and reported version #22a8a91f. Both engines, check and lint passed against a disposable package via the workflow commands. The final step runs interop/compact-encoding/runner/run.sh. The integrated hosted run belongs to qui-gsku.
