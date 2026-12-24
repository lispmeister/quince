---
id: qui-aw9d
status: closed
deps: []
links: []
created: 2026-12-24T10:51:18Z
type: task
priority: 1
assignee: lispmeister
---
# M9 — Implement signed MIME and an authenticated SMTP state machine

Build a reusable native Blood Quince SMTP client and server. Bind sender and recipient to authenticated public keys, enforce the whitelist and verify the Quince body signature before acceptance. Support MIME with attachments.

## Acceptance Criteria

Verify complete mail, fragmentation, dot transparency, signature interoperability with JS, sender substitution, unauthorized keys, malformed envelopes and payload bounds. Separate durable storage acknowledgement from validation.


## Notes

**2026-12-24T10:59:24Z**

Implemented quince_mail plus the mail_codec adapter in the shared tree. Verified in an isolated workspace with blood test quince_mail --engine vm and --engine native (9/9 each), blood build mail_codec.main, blood check and blood lint (zero findings). Node 26 interop/mail/codec/verify.mjs passed 5/5 against the actual src/crypto.ts and src/smtp/session.ts. Native and JS signatures match byte-for-byte, dot transparency and UTF-8 survive transport, binary attachments decode exactly, substituted headers and unauthorized peers are rejected. The 10 MiB signed MIME limit includes headers and base64. Only Server.ack(true, mut out) after take_mail emits final success, and failed storage emits 451. Outer headers remain outside the JS body signature. Awaiting parent integration.

**2026-12-24T11:10:13Z**

Integrated with native CLI. All five JS and MIME checks passed, including body and envelope checks, binary attachments and the 10 MiB size boundary.
