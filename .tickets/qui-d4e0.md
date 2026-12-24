---
id: qui-d4e0
status: closed
deps: [qui-copj]
links: []
created: 2026-12-24T10:17:58Z
type: task
priority: 1
assignee: lispmeister
---
# M2 — Implement the Ed25519 Noise curve adapter

Preserve the noise-curve-ed reference and implement the required public key and shared point operations using validated standard implementations in Blood.

## Acceptance Criteria

Verify seed-derived and explicit scalar cases against both the pinned JS adapter and sodium-native, check invalid input, and verify native and VM tests.


## Notes

**2026-12-24T10:25:59Z**

Fork commit 4575ef69ad0e06f79a9b602133bac2f4bb15f238, based on c58b822. Four VM and native tests passed plus three comparisons with locked JS and sodium-native using public keys, reciprocal DH, explicit scalars and rejection tests. Check, lint and adapter build passed. Reused the MIT-licensed Blood v0.0.22 private point operations with attribution. Split independent vector tests to fit the Blood VM per-test byte cap. Security review outstanding.
