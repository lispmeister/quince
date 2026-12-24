---
id: qui-fzua
status: open
deps: [qui-gsku]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port fixed and variable big integers

Own big_numbers.blood and big_numbers_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/big_numbers/. Upstream v2.19.0 test.js groups 4 (biguint64), 5 (bigint64), 6 (biguint), 7 (bigint). Match 64-bit limb order, counts, padding, signed ZigZag and values beyond one limb. Keep full precision in the reference bridge.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.
