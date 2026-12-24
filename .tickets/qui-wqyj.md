---
id: qui-wqyj
status: closed
deps: [qui-ckuq, qui-2w6f, qui-s3a5, qui-cnxf, qui-d4e0, qui-8w1e]
links: []
created: 2026-12-24T10:17:58Z
type: task
priority: 1
assignee: lispmeister
---
# M2 — Verify crypto compatibility from a clean checkout

Run the locked JS and Blood primitive matrix, include the original applicable tests, and integrate the shared runner into CI.

## Acceptance Criteria

Record source revisions, tool versions, exclusions and verification from a clean recursive clone and passing CI. Keep production security review separate.


## Notes

**2026-12-24T10:29:20Z**

Integrated hypercore-crypto 798140f, noise-curve-ed 4575ef6 and noise-handshake f9c6f5c with CI. Both Blood engines passed 116 tests. Compact Encoding still passes 73 interoperability tests. Five new adapters passed the pinned cryptographic comparisons. Checking the public recursive checkout next.

**2026-12-24T10:31:40Z**

Fresh recursive clone of Quince 916589094ed2d5a3ae41855602ea16e654df7029 with 798140f412523491ed83723eedb0b27a5565796f, 4575ef69ad0e06f79a9b602133bac2f4bb15f238 and f9c6f5c9e8d9ce7cdafed232dde58e269d6437b7. Blood 0.0.22, Linux x86-64, Node 26.15.1. Both engines passed all 116 tests, plus check, lint, all builds and Compact Encoding. All 13 Hypercore Crypto tests, two XX assertions, five Noise cipher tests, 92 identity checks and 16 curve, symmetric, SecretBox and SecretStream groups passed. Exclusions and exact JS versions in interop/crypto/README.md. No storage or sealed box port. No production security assessment. CI https://github.com/lispmeister/quince/actions/runs/51565848214 passed.
