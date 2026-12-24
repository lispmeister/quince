---
id: qui-8w1e
status: closed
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

**2026-12-24T10:23:12Z**

Fresh recursive clone of Quince 0c1a0a117a3abbcfeb7704f988fe91370156f680 pinned 566882d158940ef498b8417708ca4b4250e9cefc, descending from v2.19.0 at 3e126b262d07aee3c887668e175291d8ca1b50cb. Linux x86-64, Node 26.15.1, npm 11.17.0, Blood 0.0.22 #22a8a91f. Both engines passed all 92 tests. Check, lint and adapter build passed. Upstream passed 48/48 groups and 250/250 assertions. All 7 reference tests and 73 interoperability tests passed, including bad tags, length overflow, truncation, invalid JSON, malformed UTF-8 and surplus bytes. npm ci --ignore-scripts, npm run build and all 429 Quince tests passed. Clean git status. CI passed https://github.com/lispmeister/quince/actions/runs/51564587224
