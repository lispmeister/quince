---
id: qui-ojii
status: closed
deps: []
links: []
created: 2026-12-25T07:34:14Z
type: task
priority: 2
assignee: lispmeister
---
# Verify direct public HyperDHT delivery with an independent exe.dev VM

Follow up on qui-mlrs. Run the Blood pair test between workstation and a disposable VM using public bootstraps and synthetic mail.

## Acceptance Criteria

Check exe.dev guidance, verify the two endpoints, record signed mail results and any route limitations, then verify VM cleanup.


## Notes

**2026-12-25T07:36:42Z**

Used the official using-exe-dev skill and the existing SSH authorization to create a disposable Linux x86-64 VM. Confirmed the release executable matched the archive and build receipt for 4b07d0b. Verified both SHA-256 digests after copying only quince and quince-e2e. Each host received PING 3/3 and FIND_PEER 1/3.

**2026-12-25T07:36:42Z**

Ran ./quince-e2e ./quince --pair on the local host and the VM with fresh mutually approved identities. Both registered on public HyperDHT. The local host sent the first message and the VM replied. Both verified signed mail with the expected synthetic body and exited 0 without a configured fallback relay. The VM had no remaining Quince processes or driver account directories. The service confirmed deletion and a subsequent exact-name lookup returned no VM.
