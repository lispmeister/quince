---
id: qui-01w0
status: closed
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

## Notes

**2026-12-24T08:56:06Z**

Port 243aa974250882fd6df90d87680d7c399556b7ea. Groups 8–11 covered by buffers_tests.blood. The isolated adapter passed 15 value comparisons in both directions against v2.19.0, including cursor and truncation checks. Buffer zero length decodes as null. ArrayBuffer rejects short input before allocation where JS can zero-fill and overrun the frame. The raw variants stop at the reader boundary. Standalone 18 VM and native tests passed with Blood 0.0.22, check and lint clean. Awaiting shared runner integration.

**2026-12-24T08:58:43Z**

Integrated on blood-port at 44405cd7c98ca2046e17ebd5874868d3a5f3c4e3. Both engines passed the complete 48-test Blood workspace, check and lint passed, and all 44 interop tests passed against JS 3e126b2.
