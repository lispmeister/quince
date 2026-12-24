---
id: qui-34sm
status: closed
deps: []
links: []
created: 2026-12-24T10:51:18Z
type: task
priority: 1
assignee: lispmeister
---
# M9 — Exchange authenticated SMTP mail between native instances

Connect the native SMTP client and server to encrypted HyperDHT peer sessions with stored keys and explicit peer authorization. Build a CLI for configuring and running Quince.

## Acceptance Criteria

Run two independent executables. Deliver a signed MIME message, verify authenticated sending and receiving identities, reject unauthorized delivery and require storage acknowledgement.


## Notes

**2026-12-24T11:10:13Z**

Blood 0.0.22. The Linux native CLI in both debug and release delivered signed MIME with a 393217-byte binary attachment, preserved a queued job through revocation and worker restart, and retried via a separate relay after a silent direct endpoint. The same executable delivered signed mail across two isolated private IPv4 networks. No Node executable in the application test environment. Workspace 207/207 VM and native. SMTP is the peer protocol, incompatible with legacy JSON envelopes.

**2026-12-24T11:18:36Z**

Fresh public recursive clone of 5d4db0c passed 209 workspace tests on both engines, all reference drivers, release CLI and two-gateway SMTP. Five application cases and two isolated JS seed cases exercise real delivery, attachments, sequential listening and policy reload, signed registration and refusal, durable retry and relay fallback. Local executable dynamically links only the system C runtime on Linux. The original JS reference also passed all 429 tests after npm run build on loopback.
