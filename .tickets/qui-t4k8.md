---
id: qui-t4k8
status: closed
deps: [qui-1acp, qui-ddtb, qui-kxdk, qui-wpwp, qui-01w0]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port dynamically typed values

Own dynamic.blood and dynamic_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/dynamic/. Upstream v2.19.0 test.js groups 37 (any). Match all tags including none, booleans, nested objects and arrays, sparse entries, dates and unknown tags.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.

## Notes

**2026-12-24T10:17:35Z**

Fork commit 4c5ae31fb31c8b4e299e0ea247bdb5a676a56623 follows dates 3973b5b and requires the shared js_key_order helper. Blood 0.0.22 on Linux x86-64 passed seven group 37 tests on both VM and native engines, check and lint. Isolated runner with Node v26.15.1 matched 22 cases against v2.19.0 in both directions, including sparse arrays, a nested object, dates and all ten tags. Dynamic supports 64 levels of nesting. Unknown tags and invalid input fail. Blank buffers and sparse slots decode as null. Pending integration by qui-1acp.

**2026-12-24T10:20:39Z**

Published in lispmeister/compact-encoding 627c2e86abe2a91d15320e04f4c5cb2c265f102b. Integrated revision 566882d passed 92 workspace tests on each Blood 0.0.22 engine, check, lint, adapter build, 48 upstream groups, seven reference tests and 73 cross-language tests.
