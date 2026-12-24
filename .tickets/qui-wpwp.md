---
id: qui-wpwp
status: closed
deps: [qui-gsku]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port length-prefixed and raw strings

Own strings.blood and strings_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/strings/. Upstream v2.19.0 test.js groups 20 (string), 21 (raw string). Count UTF-8 bytes and cover multibyte characters, empty strings, malformed sequences and raw frame limits.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.

## Notes

**2026-12-24T08:56:06Z**

Port 243aa974250882fd6df90d87680d7c399556b7ea. Groups 20–21 covered by strings_tests.blood. Isolated adapter matched v2.19.0 both ways for nine strings including multibyte, empty, NUL and a 253-byte field. Tested nine extra UTF-8 sequences, including malformed and incomplete sequences, against Node replacement behavior in both framed and raw forms. Standalone 18 VM and native tests passed with Blood 0.0.22, check and lint clean. Awaiting shared runner integration.

**2026-12-24T08:58:43Z**

Integrated on blood-port at 44405cd7c98ca2046e17ebd5874868d3a5f3c4e3. Both engines passed the complete 48-test Blood workspace, check and lint passed, and all 44 interop tests passed against JS 3e126b2.
