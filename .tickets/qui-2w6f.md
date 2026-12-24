---
id: qui-2w6f
status: closed
deps: [qui-copj]
links: []
created: 2026-12-24T10:17:58Z
type: task
priority: 1
assignee: lispmeister
---
# M2 — Port Noise symmetric operations

Implement HMAC and HKDF with BLAKE2b for the pinned Noise configuration and use Blood IETF ChaCha20-Poly1305 for the cipher.

## Acceptance Criteria

Check the two HKDF blocks, ciphertext and tag bytes against JS, reject altered ciphertext and associated data, run both engines, check and lint.


## Notes

**2026-12-24T10:27:33Z**

Port commit 0bdc2e40f5064d68e2ec958d69a3e7c89b2d36ea. Confirmed hmac.js, hkdf.js and cipher.js in the locked noise-handshake 4.2.0 package match dc1f9c4398fa4335bbfdca5c4af25fdfdba86057. The isolated workspace passed Blood 0.0.22 VM and native tests (5/5), check, lint and blood build crypto_symmetric.main. The command node interop/crypto/symmetric/verify.mjs ADAPTER passed five groups against the locked JS modules. Also checked HMAC and both HKDF blocks using node:crypto. Verified both ChaChaPoly directions, IETF nonce layout, AD and packet rejection, and the 65535-byte ciphertext limit. The IK caller owns key lifecycle and counter progression. The scope is empty-info HKDF with two outputs. Security review remains outstanding.

**2026-12-24T10:28:31Z**

Published in lispmeister/noise-handshake f9c6f5c9e8d9ce7cdafed232dde58e269d6437b7. The integrated interop/crypto/run.sh passed all five adapter suites with Blood 0.0.22 and Node 26.15.1.
