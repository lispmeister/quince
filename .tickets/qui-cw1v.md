---
id: qui-cw1v
status: open
deps: [qui-gsku]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port lexicographically ordered integers

Own lexint.blood and lexint_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/lexint/. Upstream v2.19.0 test.js groups 30 (lexint: big numbers), 31 (lexint: range precision), 32 (lexint: range precision), 33 (lexint: small numbers), 34 (lexint: throws), 35 (lexint: unpack). Keep both range precision groups. Check sort order, unpacking and exceptions at width changes.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.
