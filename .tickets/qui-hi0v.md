---
id: qui-hi0v
status: open
deps: [qui-wpwp]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port JSON and raw JSON

Own json_values.blood and json_values_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/json_values/. Upstream v2.19.0 test.js groups 28 (json), 29 (raw json). Check byte compatibility for Unicode and key ordering, raw frame bounds and invalid JSON.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.
