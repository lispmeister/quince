---
id: qui-gobe
status: closed
deps: []
links: []
created: 2026-12-24T14:54:08Z
type: task
priority: 1
assignee: lispmeister
---
# M11 · Stage snapshots and recover verified transfers

Implement private files, staged grants, checkpoints, receipts, controls and atomic publication under whitelist.

## Acceptance Criteria

Prove tamper recovery, durability, snapshot safety, deduplication, disk limits, revocation and no-clobber publication.


## Notes

**2026-12-24T15:07:17Z**

Verified 119 QFILE and 116 base store process calls against eeeab38. Snapshot, chunk I/O, digest verification and recovery release the account lock for bulk reads and writes. The commit rechecks checkpoint, descriptor and grant under lock. Testing crash points and capacity next.

**2026-12-24T15:12:50Z**

Final storage fixture passed 167 transfer and 116 base store process calls with Blood 0.0.22, including a Btrfs release build, short writes via RLIMIT_FSIZE, the 16 GiB account limit, pending and retained files, duplicate receipts, grant revocation and five interrupted publication states. The bounded 4096-file account budget excludes cancelled files, released snapshots and moved publications. Verified digest and exact file generation before remote final authorization and rechecked local grant under lock. Six store tests passed on both engines, check and lint clean. SMTP grant issuance belongs to qui-88lk.

**2026-12-24T15:12:50Z**

A temporary release adapter staged 256 MiB in 4.30 s on Btrfs and copied 1,024 chunks with digest checks, durable progress on both ends, publication and receipt in 25.81 s. Independent SHA-256 matched. All 1,831 concurrent account identity reads succeeded, with a 128 ms maximum. Network and 1 GiB measurements belong to qui-9tuc.
