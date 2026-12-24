---
id: qui-6oqz
status: closed
deps: [qui-1acp]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port generic and raw arrays

Own arrays.blood and arrays_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/arrays/. Upstream v2.19.0 test.js groups 26 (array), 27 (raw array). Test element codec composition, the item-count bound and forward progress for raw reads.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.

## Notes

**2026-12-24T10:18:23Z**

Isolated fork commit 5c2bebc on 44405cd with shared key_order.blood present passed 54/54 on both VM and native Blood 0.0.22, check and lint. Compared 11 array cases both ways against 3e126b2, covering bool, raw bool and uint arrays including count 253. Added item-count and stalled callback rejections. Element callbacks receive a reader snapshot and return (Option<T>, end byte position).

**2026-12-24T10:20:39Z**

Published in lispmeister/compact-encoding 888d35001974306830f5d2767e2f0cfd9c537628. Integrated revision 566882d passed 92 workspace tests on each Blood 0.0.22 engine, check, lint, adapter build, 48 upstream groups, seven reference tests and 73 cross-language tests.
