---
id: qui-nwaj
status: open
deps: [qui-ddtb]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port typed numeric arrays

Own typed_arrays.blood and typed_arrays_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/typed_arrays/. Upstream v2.19.0 test.js groups 12 (uint16array), 13 (uint32array), 14 (int16array), 15 (int32array), 16 (biguint64array), 17 (bigint64array), 18 (float32array), 19 (float64array). Cover all eight element types. Verify element counts, endianness and byte bounds before allocation.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.
