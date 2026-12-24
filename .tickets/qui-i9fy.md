---
id: qui-i9fy
status: open
deps: [qui-1acp, qui-wpwp]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port records and nested records

Own records.blood and records_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/records/. Upstream v2.19.0 test.js groups 46 (record), 47 (record - nested), 48 (stringRecord). Test nested key and value codecs, ordered keys, empty records and stringRecord.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.
