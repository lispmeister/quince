---
id: qui-hi0v
status: closed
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

## Notes

**2026-12-24T10:20:39Z**

Five isolated tests passed on Blood 0.0.22 VM and native. Verified both directions for raw and framed JSON with 11 values per codec. Added invalid document tests, duplicate property handling, numeric key order, binary64 exponent thresholds, Unicode and bounded raw reads.

**2026-12-24T10:20:39Z**

Published in lispmeister/compact-encoding a278b14ecb1724a0767010de80ef0110301bf6ea. Integrated revision 566882d passed 92 workspace tests on each Blood 0.0.22 engine, check, lint, adapter build, 48 upstream groups, seven reference tests and 73 cross-language tests.
