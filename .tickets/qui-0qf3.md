---
id: qui-0qf3
status: closed
deps: []
links: []
created: 2026-12-24T14:54:08Z
type: task
priority: 1
assignee: lispmeister
---
# M11 · Bind signed offers and negotiate native file sessions

Define QFILE/1, validate offer metadata, bind it to signed mail and gate peer delivery.

## Acceptance Criteria

Reject forged or ambiguous offers, verify a signed round trip, and refuse unsupported peers safely.


## Notes

**2026-12-24T15:00:13Z**

Implemented QFILE/1 signed multipart binding, canonical validation, safe labels, 4 GiB aggregate cap, refusal before MAIL and durable unsupported queue status. Rechecked policy under account lock at enqueue and publication. Both engines pass offer tests. Check, lint and interop/mail pass (6 MIME, 116 storage checks, 7 delivery cases).
