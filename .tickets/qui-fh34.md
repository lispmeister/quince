---
id: qui-fh34
status: closed
deps: []
links: []
created: 2026-12-24T12:56:01Z
type: bug
priority: 1
assignee: lispmeister
---
# Keep a positive SMTP DATA result across transport cleanup

Review qui-a53p, finding 03 at 44303ab. 44303ab delivery/delivery.blood:54–76,91–105

The SMTP client records acceptance after the DATA 250 response in mail/smtp.blood:301–306. Omit only the 221 reply after receiving QUIT. The receiver stored the mail, but the client retained the job. A JS peer produced CLI status 75. With two native peers, losing only the final UDX ACK after 221 also caused a retry. Removing the first copy from the inbox before retry defeats duplicate detection. Preserve the positive DATA result across bounded connection cleanup and acknowledge duplicate FINs briefly. Keep retrying when the storage response itself is missing.

## Acceptance Criteria

A missing 221 or final ACK must not retry a stored message. Preserve pre-ACK error behavior and bound cleanup.


## Notes

**2026-12-24T13:12:22Z**

A positive DATA reply commits delivery. Bounded QUIT cleanup and a short receiver drain handle missing 221 and a lost final ACK. The proxy observes the repeated FIN and a second ACK. Missing DATA receipts still leave mail queued.
