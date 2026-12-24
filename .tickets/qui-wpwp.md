---
id: qui-wpwp
status: open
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
