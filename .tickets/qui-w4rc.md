---
id: qui-w4rc
status: closed
deps: []
links: []
created: 2026-12-24T08:05:16Z
type: task
priority: 2
assignee: lispmeister
---
# M2 — Inventory compatible cryptographic operations and test vectors

Own interop/crypto/ inventory only. Map required operations from the locked JS dependencies to Blood APIs and upstream interoperability tests. Use public test data only.

## Acceptance Criteria

Record versions, source locations, input and output formats, vector sources and missing API coverage. Separate primitive tests from Noise session tests.

## Notes

**2026-12-24T08:11:23Z**

Mapped 10 locked packages and upstream test revisions in interop/crypto/README.md. Cross-checked package versions, published entry points, local links, and Blood 0.0.22 signatures. Node 26.15.1 passed public reference comparisons for unkeyed and keyed BLAKE2b, namespace bytes, and the first sodium-native Ed25519 signature fixture. Blood vector execution and IK session tests belong to later implementation. The exact libsodium prebuild revision is unconfirmed.
