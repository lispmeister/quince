---
id: qui-e5qe
status: closed
deps: []
links: []
created: 2026-12-24T11:41:08Z
type: task
priority: 1
assignee: lispmeister
---
# P3 — Finish mail configuration and SMTP and MIME compatibility

Provide persistent account defaults and a single service interface for incoming mail, queue workers and agent endpoints, local SMTP submission and broader SMTP, MIME and attachment compatibility.

## Acceptance Criteria

Test actual configured native service clients delivering to a signed peer with automatic retries, attachments and authorization. Document configuration and preserve existing CLI behavior.


## Notes

**2026-12-24T12:04:05Z**

Local service portion ready for integration. Added quince_agent.service_loop for supervised HTTP, POP3 and SMTP with cooperative shutdown. Preserved agent HTTP_PORT POP3_PORT. SMTP AUTH PLAIN/LOGIN, EHLO, SIZE, 8BITMIME, RSET, dot transparency, one authorized recipient and durable acknowledgement. Configured username, key aliases, safe identity/header replacement, signed raw MIME, HTTP base64 attachments and UTF-8 filenames. See agent/README.md and mail/README.md. Isolated Linux Blood 0.0.22 check and lint clean. 21 unit tests passed each VM/native/native release, five JS codec cases and two real loopback agent cases passed including a configured process, signed 65,537-byte attachment delivered to a second account via flush, refusal after contact revocation and storage failure. Python smtplib nested multipart and poplib auth also passed. Automatic retry worker and service configuration integration remain with root.

**2026-12-24T12:05:18Z**

Added atomic settings, opt-in networking, key aliases and a supervised run command. Full app delivery tests passed including Python smtplib with a binary attachment, revocation, retries, dual-worker exclusion and TypeScript signature validation.
