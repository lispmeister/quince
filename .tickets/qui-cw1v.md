---
id: qui-cw1v
status: closed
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

## Notes

**2026-12-24T08:56:40Z**

Blood 0.0.22, Linux x86-64. Isolated fork commit 24647bf5ba2c7b6983d7166e602bdb78655d1101 translated upstream groups 30–35. blood test --engine vm and blood test --engine native both passed all 14 tests in the isolated checkout. blood check and blood lint passed. Split the million-value sorting test across the eight default seeds after exceeding the VM byte cap in a single test. A disposable adapter matched upstream v2.19.0 with Node v26.15.1 on 16,240 values including the reference jumps and precision sweep and values near powers of two. Committed fixtures cover 23 successful cases and 3 standalone decode rejections. JS loses precision on large values and emits undecodable standalone values for 2^32..2^32+250. See interop/compact-encoding/lexint/README.md. Pending integration by qui-1acp.

**2026-12-24T08:58:43Z**

Integrated on blood-port at 44405cd7c98ca2046e17ebd5874868d3a5f3c4e3. Both engines passed the complete 48-test Blood workspace, check and lint passed, and all 44 interop tests passed against JS 3e126b2.
