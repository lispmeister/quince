---
id: qui-nwaj
status: closed
deps: [qui-ddtb]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port typed numeric arrays

Own typed_arrays.blood and typed_arrays_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/typed_arrays/. Upstream v2.19.0 test.js groups 12 (uint16array), 13 (uint32array), 14 (int16array), 15 (int32array), 16 (biguint64array), 17 (bigint64array), 18 (float32array), 19 (float64array). Cover all eight element types. Verify element counts, endianness and byte bounds before allocation.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.

## Notes

**2026-12-24T10:15:55Z**

Port cc8fccb63c4dffd170849c68e94bff24bfbcc5e8. Upstream groups 12–19. Isolated adapter compared 34 arrays of eight types in both directions against v2.19.0, rejected every truncated prefix and rejected oversized counts for all eight types. The adapter passes concatenated big-endian lane bits in hex. The wire uses little-endian bits and a uint element count. Standalone 61/61 tests and isolated adapter workspace 66/66 passed in default and native runs on Blood 0.0.22. Check and lint clean. Awaiting shared runner integration.

**2026-12-24T10:20:39Z**

Published in lispmeister/compact-encoding 8e04ce9973f8777db41554a65dc4cee6626f0ef6. Integrated revision 566882d passed 92 workspace tests on each Blood 0.0.22 engine, check, lint, adapter build, 48 upstream groups, seven reference tests and 73 cross-language tests.
