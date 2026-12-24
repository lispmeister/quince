---
id: qui-ud9d
status: closed
deps: [qui-gsku]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port signed and fixed-width integer codecs

Own integers.blood and integers_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/integers/. Upstream v2.19.0 test.js groups 2 (int). Use uint for ZigZag. Include the fixed byte widths needed by consumers and test sign transitions, little-endian widths and explicit range limits.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.

## Notes

**2026-12-24T08:58:43Z**

Implemented ZigZag and checked 1–8 byte integers in fa0790e and consolidated the native ZigZag calls in 44405cd. The combined runner passed 111 signed and fixed-width cases in both directions. Oversized values fail before appending.
