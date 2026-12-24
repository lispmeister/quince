---
id: qui-ibem
status: closed
deps: [qui-ku6t, qui-5vi5, qui-u122, qui-9ruk]
links: []
created: 2026-12-24T08:05:16Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Verify two-way integer interoperability

Own interop/compact-encoding/runner/ in Quince. Run the independent JS and Blood implementations against each other.

## Acceptance Criteria

Both directions pass the handover example and boundary cases. Assert exact bytes and final cursor. Reject truncated inputs. Provide a single reproducible command.

## Notes

**2026-12-24T08:46:58Z**

On Linux x86-64, interop/compact-encoding/runner/run.sh built the adapter at the workspace root with Blood 0.0.22, ran 48 upstream groups and seven reference tests, then passed all seven cross-language tests under Node v26.15.1. Both directions matched all five vectors including offsets 1, 4 and 13 for the handover. All 91 truncated prefixes failed in each direction.
