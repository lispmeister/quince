---
id: qui-gsku
status: in_progress
deps: [qui-ibem, qui-6vxr]
links: []
created: 2026-12-24T08:05:16Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Integrate the first codec and automate verification

Integration owner updates the Quince pin and CI workflow. Use the latest stable Blood release and record the tested version.

## Acceptance Criteria

Run reference, native and bidirectional uint checks from a fresh recursive checkout. Confirm the fork commit is reachable and the CI job exercises blood-rewrite.
