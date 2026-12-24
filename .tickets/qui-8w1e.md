---
id: qui-8w1e
status: in_progress
deps: [qui-1acp, qui-ud9d, qui-ddtb, qui-fzua, qui-01w0, qui-nwaj, qui-wpwp, qui-9905, qui-6oqz, qui-hi0v, qui-cw1v, qui-kxdk, qui-t4k8, qui-ruon, qui-6lnh, qui-i9fy]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Verify complete Compact Encoding compatibility from a clean clone

Integration owner merges the family commits, publishes the tested fork revision and updates the Quince gitlink. Reconcile all 48 upstream groups including uint against interop/compact-encoding/reference/README.md. Document any justified runtime exclusions.

## Acceptance Criteria

From a fresh recursive clone run the original suite, VM and native Blood tests, check, lint, adapter builds and bidirectional interoperability for every family. Record revisions, tested versions, malformed-input results and passing CI evidence.

## Notes

**2026-12-24T10:21:28Z**

Mapped all 48 groups to fixtures in interop/compact-encoding/runner/README.md, including the supported input domain and runtime exclusions. Local integrated build passed both engines, check, lint, upstream npm test and two-way runner. Verifying public recursive checkout next.
