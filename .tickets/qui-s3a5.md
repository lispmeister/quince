---
id: qui-s3a5
status: closed
deps: [qui-copj]
links: []
created: 2026-12-24T10:17:58Z
type: task
priority: 1
assignee: lispmeister
---
# M2 — Port sodium SecretBox for datagrams

Implement the XSalsa20-Poly1305 SecretBox wire format required in the plan with Blood primitives and public reference fixtures.

## Acceptance Criteria

Compare against locked sodium-native for empty and varied sizes, handle short and corrupt packets, and verify both directions, both engines, check and lint.


## Notes

**2026-12-24T10:24:32Z**

Port commit 2ea7fa8a9079654ec8bd7fffa5495394617b6fbc. The isolated workspace passed Blood 0.0.22 VM and native tests (4/4 total), check, lint and blood build crypto_secretbox.main. Ran node interop/crypto/secretbox/verify.mjs ADAPTER against locked sodium-native 5.0.10. All four JS groups passed with 18 sizes from empty through 65507 bytes, both conversion directions, detached/combined comparison, nonce layouts, and corrupt, miskeyed and short input rejection. The public 131-byte libsodium fixture and source revision are in secretbox_tests.blood. The caller supplies the unique nonce and owns replay policy. Authentication uses std.crypto.poly1305_mac and ct_eq_fixed before decryption. Passing interoperability tests leaves independent security review outstanding.

**2026-12-24T10:28:31Z**

Published in lispmeister/hypercore-crypto d4ba5b7cf91f022e3a5a92e85e06366b1c935d5c. The integrated interop/crypto/run.sh passed all five adapter suites with Blood 0.0.22 and Node 26.15.1.
