---
id: qui-y6rt
status: closed
deps: []
links: []
created: 2026-12-24T12:56:01Z
type: bug
priority: 2
assignee: lispmeister
---
# Fail over after a stale DHT relay returns an empty reply

Review qui-a53p, finding 07 at 44303ab. hyperdht ffe1426 direct_client.blood:84–88

Expire a JS relay registration between FIND_PEER and PEER_HANDSHAKE in the two-seed maintained fixture. HyperDHT 6.29.0 lib/router.js:133–136 returns a null value. Native code treats this as a rejection and exits 4 without trying the working seed. negotiated.blood:70–73 only retries a timeout. Distinguish an unavailable route from an authenticated refusal and try the remaining bounded candidates only for the former.

## Acceptance Criteria

Try a working route after an expired registration, retaining terminal authenticated denials and a bounded deadline.


## Notes

**2026-12-24T13:01:38Z**

Reproduced the empty-reply failure on loopback with two pinned JS seeds before the fix. Matching successful RPCs without a value now trigger immediate failover in the bounded negotiation loop. Authenticated denials and other failures stay terminal. A separate two-registration denial case confirms no second relay handshake. In an isolated dependency workspace, Blood 0.0.22 passed 38 HyperDHT tests on VM and native, check/lint and builds of both adapters. Node 26.15.1 passed all 20 maintained and 8 direct loopback cases.
