---
id: qui-tglw
status: closed
deps: []
links: []
created: 2026-12-24T10:51:18Z
type: task
priority: 1
assignee: lispmeister
---
# M8 — Exchange encrypted UDX traffic via a blind relay

Route inbound UDX streams through an authorized relay using matching tokens. Exercise an encrypted exchange between independent Blood peers.

## Acceptance Criteria

Verify JS compatibility for control messages and forward encrypted data bidirectionally with no relay access to plaintext or end-to-end keys. Reject mismatched tokens and endpoints, clean up associations and verify the isolated test in CI.


## Notes

**2026-12-24T11:02:34Z**

Published libudx 2952afb, hyperdht b175e28 and blind-relay a99b9a2. Each peer authenticated 65,537 bytes through a separate Blood relay process. Mismatched tokens refused. The two live cases passed 20 consecutive runs, with 51 integrated tests on both engines. Control messages tested with JS. The two-port service and inner IK framing target Blood peers.

**2026-12-24T11:10:13Z**

Verified CI on 01711dc https://github.com/lispmeister/quince/actions/runs/51571258232. Native SMTP also exercised automatic relay fallback after a silent direct endpoint with two approved peer identities and separate relay credentials.
