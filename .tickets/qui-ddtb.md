---
id: qui-ddtb
status: open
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
