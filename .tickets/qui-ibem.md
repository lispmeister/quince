---
id: qui-ibem
status: open
deps: [qui-ku6t, qui-5vi5]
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
