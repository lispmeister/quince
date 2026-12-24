---
id: qui-ruon
status: closed
deps: [qui-1acp]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port framed values

Own frames.blood and frames_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/frames/. Upstream v2.19.0 test.js groups 38 (framed). Use uint length and a bounded child reader. Test skipping unused frame bytes and rejecting short payloads.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.

## Notes

**2026-12-24T10:18:23Z**

Isolated fork commit 5c2bebc on 44405cd with shared key_order.blood present passed 54/54 on both VM and native Blood 0.0.22, check and lint. Compared 12 framed uint and UTF-8 cases both ways against 3e126b2. Tested skipping unused bytes, bounding child reads, rejecting a missing frame tail even when the child fits and rollback on size mismatch.

**2026-12-24T10:20:39Z**

Published in lispmeister/compact-encoding 888d35001974306830f5d2767e2f0cfd9c537628. Integrated revision 566882d passed 92 workspace tests on each Blood 0.0.22 engine, check, lint, adapter build, 48 upstream groups, seven reference tests and 73 cross-language tests.
