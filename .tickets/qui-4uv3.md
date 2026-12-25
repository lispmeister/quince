---
id: qui-4uv3
status: in_progress
deps: []
links: []
created: 2026-12-25T14:43:46Z
type: task
priority: 2
assignee: lispmeister
---
# Exercise multi-account mail workflows during the alpha freeze

Exercise the native SMTP, POP3, HTTP and file paths under everyday usage with isolated disposable users and an installed candidate.

## Acceptance Criteria

Run repeatable Blood-only client, fault, and interoperability checks. Record data integrity and any real-user or client testing still outstanding.


## Notes

**2026-12-25T14:48:20Z**

Verified the Linux archive installer and compared the installed bytes with the build receipt. In the 1024 MiB test the receiver resumed at 268697600 bytes. Signed concurrent mail arrived at 273154048 and 323223552 bytes. The three-way 24 MiB test, crash recovery, lost receipt replay, real ENOSPC and resumed 1835008-byte checkpoint passed.

**2026-12-25T14:53:53Z**

The previous archive passed all four NAT routes and the 256 MiB relay-to-direct switch at 20971520 bytes, plus automatic relay and direct outage recovery. Added an actual socket test of interrupted POP3 deletion with a third account delivering to the active maildrop. Confirmed the newer driver against the earlier installed archive.
