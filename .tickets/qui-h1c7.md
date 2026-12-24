---
id: qui-h1c7
status: closed
deps: []
links: []
created: 2026-12-24T14:54:09Z
type: task
priority: 1
assignee: lispmeister
---
# M13 · Administer peer grants and signed introductions

Implement key-bound alias replacement and revocation, invitations, explicit delegation, replay and expiry checks and APIs.

## Acceptance Criteria

Exercise 3 accounts, mutual grants, forged and replayed requests, explicit approval, delegation and revocations.


## Notes

**2026-12-24T15:20:55Z**

Added canonical peer inspection and grant controls to CLI and authenticated HTTP, alias compare-and-replace across configuration updates, revocation records, per-introducer delegation and signed introductions queued for the M13 transport worker. See docs/native-peers.md for routes, limits and examples.

**2026-12-24T15:20:55Z**

Blood 0.0.22 check, changed-file lint, both release binaries, three tests on VM and native passed. The five interop/store/peers.mjs scenarios exercise three accounts, a separate reciprocal grant before live mail, verified signatures, wrong sender and target, changed-content replay with a valid signature, expiry, explicit and delegated decisions, revocation, alias replacement, blocked work and failure during approval. Also passed all 116 baseline storage checks plus all five service and seven agent scenarios with the concurrent transfer and presence sources.

**2026-12-24T15:20:55Z**

A zero file-size limit reproduced a pending request granting access after an approval error. Reordered writes to commit the decision first and require local confirmation after an interrupted grant. Logged and verified both failure boundaries. The companion network ticket qui-zdy8 covers transport, presence and live introduction delivery.
