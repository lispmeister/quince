---
id: qui-mgua
status: closed
deps: [qui-bnlv]
links: []
created: 2026-12-24T10:47:58Z
type: task
priority: 1
assignee: lispmeister
---
# M8 — Port Protomux and blind relay pairing

Implement the Protomux channel wire protocol and blind-relay v1.4.0 session pairing required to relay UDX. Preserve both upstream forks, test interoperability with the pinned JavaScript client and server.

## Acceptance Criteria

Compare channel open, message and close with JS. Exercise relay pair and unpair in both roles, refusal and unknown tokens, bounds and invalid inputs. Verify native and VM tests and provide a relay pairing API for end-to-end testing.


## Notes

**2026-12-24T10:56:09Z**

Protomux blood-port 1ad4ad0 (3.10.1) and blind-relay blood-port c9dfb44 (1.4.0) implement single-channel control, batch and message framing plus client/server token pairing, refusal, cancellation and ownership cleanup. See BLOOD.md in each fork for the supported bounds. Blood check and lint clean. Eight Blood tests passed on VM, native and native --release. Upstream Protomux JS 16/16 tests passed. Upstream blind-relay JS 2/2 tests passed with the disposable helper binding explicitly to loopback. Compiled relay_pairing.main and ran node interop/relay/pairing/verify.mjs ADAPTER against the locked JS client and server. All 40 trace checks passed including both roles, stream IDs and relayTo calls, unknown tokens, unpair, refusal, close and corked messages. Control pairing only, with UDX data transfer tracked by qui-tglw.

**2026-12-24T11:02:34Z**

Published protomux 6d4cf16 and blind-relay 208477b. Both JS roles passed 40 adapter checks, all nine native and VM control and forwarding tests passed.
