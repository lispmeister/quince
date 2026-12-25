---
id: qui-whfk
status: closed
deps: []
links: []
created: 2026-12-25T07:40:44Z
type: task
priority: 2
assignee: lispmeister
---
# Exercise resumable MP4 transfer on public HyperDHT between local host and exe.dev

Follow up on qui-ojii using a user-authorized real MP4 over the separate file protocol. Use disposable identities on independent hosts. Do not copy the fixture over SSH.

## Acceptance Criteria

Verify the signed offer, direct file route, partial progress across a receiver restart, byte count, digest and receipts. Check sender cleanup and remove only the temporary test resources.


## Notes

**2026-12-25T07:44:05Z**

Tested the Linux x86-64 release from 4b07d0b using native Quince CLI on workstation and a fresh exe.dev VM. Verified both binaries by SHA-256. Only the executables and disposable public keys were copied to the VM for setup. Selected a 20,163,196-byte local MP4, used a private copy with a generic name, and sent it via enqueue --file using mutual grants, public HyperDHT and no fallback relay.

**2026-12-25T07:44:05Z**

Local to VM passed in 98 seconds including the interruption. The signed message was 8,297 bytes. Signalled the receiving supervisor after 1,310,720 bytes, then verified the durable checkpoint at 2,621,440 bytes after clean exit. The partial was unpublished. The restarted receiver retained the transfer ID and progressed beyond the checkpoint. A separate message from the VM arrived during the pull at 6,291,456 verified bytes. Both endpoints recorded completion and a receipt. The file SHA-256 matched, the inbox retained one unchanged signed message, and the sender released the snapshot and hash table.

**2026-12-25T07:45:48Z**

VM to local passed in 91 seconds with an 8,309-byte signed message and a second separate file transfer. Compared the returned file byte for byte with the original under HOME/tmp. Both identities had two complete records with verified equal to total and receipt true. Transfer snapshots were released. All observed routes were direct. No Quince-operated DHT nodes or fallback relay were used.

**2026-12-25T07:45:48Z**

Both supervisors exited 0 after SIGTERM. The local host reported DHT withdrawal unconfirmed. Its disposable public registration may persist until expiry. Verified VM deletion using an exact-name lookup, removed the local test directory and left the original file unchanged.
