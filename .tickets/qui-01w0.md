---
id: qui-01w0
status: open
deps: [qui-gsku]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port byte buffers and raw bytes

Own buffers.blood and buffers_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/buffers/. Upstream v2.19.0 test.js groups 8 (buffer), 9 (arraybuffer), 10 (raw), 11 (raw uint8array). Distinguish null, empty and raw buffers, including raw uint8array at EOF. Check bounds before allocation.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.
