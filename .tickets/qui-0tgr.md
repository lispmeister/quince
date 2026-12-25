---
id: qui-0tgr
status: closed
deps: []
links: []
created: 2026-12-25T08:02:31Z
type: task
priority: 1
assignee: lispmeister
---
# Cross-network Blood file, client and compatibility tests

Automate bidirectional QFILE including restart, concurrent mail, revocation, SMTP staging and POP3 retrieval on independent hosts. Support cross-platform and mixed native binary pair testing.

## Acceptance Criteria

Repeatable opt-in Blood modes verify signed MIME, bytes, receipts, restored progress, and policy. Test live across public networks.


## Notes

**2026-12-25T08:10:03Z**

Implemented --pair-files [MiB] in Blood with e2e/WAN.md and shared authenticated SMTP setup. Two independent processes against a private loopback bootstrap each exited 0 at 4, 20, 64 and 256 MiB in both directions. The 20 MiB run stopped at 1048576 bytes and restored the blocked checkpoint. Concurrent mail arrived at that count, with signed POP3 offers, byte comparison, transfer receipts and snapshot cleanup all passing. The 256 MiB run resumed from 1310720 bytes. The regular 64 MiB driver also exited 0, and blood check e2e and blood lint e2e passed. Stopped the temporary seed and removed its account after each run. Public network verification remains open.

**2026-12-25T08:24:53Z**

Both public --pair-files 20 runs (previous and new builds) on workstation and disposable exe.dev peer exited 0 on both ends. New build resumed at 1 MiB, received concurrent mail at that point and verified exact bytes, staged SMTP, signed POP3 references, revocation and receipts. Automated --pair-ssh 8 exited 0 with two PASS lines. ARM64 relay-host to x86-64 VM --pair-files 8 also exited 0/0, both legs direct. VM removed. ssh exe.dev ls --json returned an empty list for the created name. Unconfirmed withdrawal warnings recorded in the porting log.
