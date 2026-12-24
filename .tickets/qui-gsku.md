---
id: qui-gsku
status: closed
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

## Notes

**2026-12-24T08:48:30Z**

Verified fresh recursive clone of Quince d7289378fb5b2ae8a6be40c312dc3ecd2bee330b and reachable fork revision 19e08274166755f927a741fcc196efb764d2dbd2. GitHub Actions https://github.com/lispmeister/quince/actions/runs/51548769805 passed with stable Blood 0.0.22 (#22a8a91f). Locally and in CI, VM and native passed 8/8 each, check and lint passed, adapter built, upstream passed 48/48, reference and interop each passed 7/7. Clean clone also passed npm run build and all 429 Quince tests.
