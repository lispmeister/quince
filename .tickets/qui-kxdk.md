---
id: qui-kxdk
status: closed
deps: [qui-ud9d]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port date encoding

Own dates.blood and dates_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/dates/. Upstream v2.19.0 test.js groups 36 (date). Represent signed Unix milliseconds, including values before the epoch.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.

## Notes

**2026-12-24T10:13:50Z**

Isolated fork commit 3973b5bd89ca1bd8bb54a59c8b01f6e93c55a9f8. Blood 0.0.22, Linux x86-64. All three group 36 tests passed with blood test --engine vm dates_tests.blood and --engine native, plus blood check and blood lint. Thirteen dates matched in both directions in the isolated runner at upstream 3e126b2. The reference loses the sign of timestamps below −2^52 ms due to Number rounding. The native implementation preserves that wire behavior and rejects out-of-range dates.

**2026-12-24T10:20:39Z**

Published in lispmeister/compact-encoding 632e9ca84719856283d10588193a1017ccdb3b6c. Integrated revision 566882d passed 92 workspace tests on each Blood 0.0.22 engine, check, lint, adapter build, 48 upstream groups, seven reference tests and 73 cross-language tests.
