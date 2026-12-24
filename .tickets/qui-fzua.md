---
id: qui-fzua
status: closed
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

## Notes

**2026-12-24T08:54:59Z**

Isolated fork commit 0dfc4018b51cac39bde7d4d54d1651d30fa4981e on 19e0827 is ready for integration. Blood 0.0.22 passed 13/13 VM and native tests (9 new), check and lint. Compared all 30 cases in both directions against v2.19.0 at 3e126b2 using an isolated adapter, including every last-byte truncation, signed limits, padding and the 253-limb count prefix. Fixed codecs take u64/i64. Variable codecs use std.bigint.BigInt up to std.bigint.MAX_LIMBS encoded limbs. Numeric adapter strings preserve the full decimal value.

**2026-12-24T08:58:43Z**

Integrated on blood-port at 44405cd7c98ca2046e17ebd5874868d3a5f3c4e3. Both engines passed the complete 48-test Blood workspace, check and lint passed, and all 44 interop tests passed against JS 3e126b2.
