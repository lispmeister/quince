---
id: qui-6oqz
status: open
deps: [qui-1acp]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port generic and raw arrays

Own arrays.blood and arrays_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/arrays/. Upstream v2.19.0 test.js groups 26 (array), 27 (raw array). Test element codec composition, the item-count bound and forward progress for raw reads.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.
