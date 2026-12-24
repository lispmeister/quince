---
id: qui-ckuq
status: closed
deps: [qui-copj]
links: []
created: 2026-12-24T10:17:58Z
type: task
priority: 1
assignee: lispmeister
---
# M2 — Port identity and hashing operations

Use Blood standard APIs for sodium-compatible Ed25519 keys, signatures, BLAKE2b, batch hashes and namespaces. Include random seed handling and secret import validation.

## Acceptance Criteria

Run applicable upstream cases and public vectors. Verify wrong-key and altered-message rejection and independent JS comparisons.


## Notes

**2026-12-24T10:27:07Z**

Implemented in hypercore-crypto blood-port local 2638a44. Ed25519 identities use linear std.crypto.Secret, clear seeds and imported sodium buffers, and validate the embedded public key. Checked random layer and short reads, RFC 8032 public vector, altered messages, wrong keys and malformed lengths. Added BLAKE2b-256, keyed and variable-size batch hashes, namespaces and discovery keys. With Blood 0.0.22, blood check, blood lint and eight tests on VM, native and native --release passed. Upstream npm test passed 13 tests and 28 assertions. Built crypto_identity.main in an isolated workspace. node interop/crypto/identity/verify.mjs ADAPTER passed 92 checks against Quince-locked hypercore-crypto and sodium-universal using only public fixtures. Ready for integration.

**2026-12-24T10:28:31Z**

Published in lispmeister/hypercore-crypto e6d25d107165e7c7d378c6c36cf26611dea76553. The integrated interop/crypto/run.sh passed all five adapter suites with Blood 0.0.22 and Node 26.15.1.
