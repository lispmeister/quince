---
id: qui-ddtb
status: closed
deps: [qui-gsku]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port floating-point scalars

Own floats.blood and floats_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/floats/. Upstream v2.19.0 test.js groups 3 (float64). Cover unaligned input, signed zero, finite extremes, NaN and infinity. Include float32 for consumers.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.

## Notes

**2026-12-24T08:58:43Z**

Fork 1f76325 implements IEEE 754 scalar encoding and tests for unaligned frames, subnormals, signed zero, finite extremes, NaN and infinity. All 20 binary32 and binary64 cases matched the pinned JS implementation in both directions.
