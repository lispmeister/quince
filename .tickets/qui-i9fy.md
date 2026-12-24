---
id: qui-i9fy
status: closed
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

## Notes

**2026-12-24T10:18:23Z**

Isolated fork commit 5c2bebc on 44405cd requires shared key_order.blood for Object.keys order. Passed 54/54 on both VM and native Blood 0.0.22, check and lint. Compared 11 cases both ways against 3e126b2, covering nested and empty records, embedded NUL, special and numeric keys. Duplicate keys keep the final value. Generic record key-value pairs must advance at least one byte.

**2026-12-24T10:20:39Z**

Published in lispmeister/compact-encoding 888d35001974306830f5d2767e2f0cfd9c537628. Integrated revision 566882d passed 92 workspace tests on each Blood 0.0.22 engine, check, lint, adapter build, 48 upstream groups, seven reference tests and 73 cross-language tests.
