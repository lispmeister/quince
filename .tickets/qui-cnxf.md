---
id: qui-cnxf
status: closed
deps: [qui-copj]
links: []
created: 2026-12-24T10:17:58Z
type: task
priority: 1
assignee: lispmeister
---
# M2 — Port sodium SecretStream for ordered records

Support header initialization, message and final records, rekey and authenticated sequential delivery in Blood.

## Acceptance Criteria

Check cross-language records and rekey against locked sodium-native. Reject reordered or damaged frames. Run VM and native tests, check and lint.


## Notes

**2026-12-24T10:25:39Z**

Blood 0.0.22, Linux x86-64, Node v26.15.1. Isolated hypercore-crypto commit 517b06516c832e9e2d7514846f34816ae0628a0a uses sodium SecretStream framing from libsodium 35770039a37d1d96b03e3afe05c757973eb12063, with Blood ChaCha20/Poly1305. The linear state clears on FINAL and requires explicit wipe. Uncached VM and native passed 5/5 package tests including 4 SecretStream cases, plus check and lint. Built crypto_secretstream.main then ran node interop/crypto/secretstream/verify.mjs ADAPTER against sodium-native 5.0.10 and sodium-secretstream 1.2.0. All four passed, covering public 00..1f key, both directions, PUSH/MESSAGE/REKEY/FINAL, explicit and counter-wrap rekey (native fixture), associated data, padding, empty frames and rejection of changed, replayed, reordered and incomplete streams. Independent review remains required before production. Pending integration.

**2026-12-24T10:28:31Z**

Published in lispmeister/hypercore-crypto 10313b39307519a4c4719514f3a293c73bed379a. The integrated interop/crypto/run.sh passed all five adapter suites with Blood 0.0.22 and Node 26.15.1.
