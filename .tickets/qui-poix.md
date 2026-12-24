---
id: qui-poix
status: closed
deps: []
links: []
created: 2026-12-24T12:56:02Z
type: bug
priority: 2
assignee: lispmeister
---
# Route queued UDX acknowledgments correctly across migration

Review qui-a53p, finding 18 at 44303ab. libudx c45c02d mux.blood:125–140,171–185

Migrate a stream from remote ID 2 to ID 3 while all 64 slots are active. A challenge and 63 other frames fill one send batch. An ACK generated from data on the old path stays queued. The next receive batch confirms migration before the ACK drains. Router.poll sent it to the new endpoint with ID 2, which can refer to an unrelated stream. Reproduced on VM and native with the in-memory router. Rebuild queued ACKs on migration or keep each encoded datagram bound to its original endpoint.

## Acceptance Criteria

In a full 64-stream batch an ACK must never use a stale stream ID at the new endpoint after migration.


## Notes

**2026-12-24T12:58:02Z**

Rebuild queued state ACKs on migration. Before the fix a full 64-stream send batch left a queued ACK carrying ID 2 for the peer migrated to ID 3. The new deterministic test and all 28 other libudx tests passed in an isolated package copy on VM and native Blood 0.0.22. blood check and blood lint passed.
