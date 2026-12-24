---
id: qui-t4k8
status: open
deps: [qui-1acp, qui-ddtb, qui-kxdk, qui-wpwp, qui-01w0]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port dynamically typed values

Own dynamic.blood and dynamic_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/dynamic/. Upstream v2.19.0 test.js groups 37 (any). Match all tags including none, booleans, nested objects and arrays, sparse entries, dates and unknown tags.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.
