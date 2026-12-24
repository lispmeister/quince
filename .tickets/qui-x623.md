---
id: qui-x623
status: closed
deps: []
links: []
created: 2026-12-24T12:56:01Z
type: bug
priority: 2
assignee: lispmeister
---
# Preserve signed MIME and correct octet counts over POP3

Review qui-a53p, finding 09 at 44303ab. 44303ab agent/pop3.blood:24–26,56–61,81–86

Send a CLI body with no trailing newline. POP3 announced 520 octets but the unstuffed message contained 522. The exact stored MIME passed the reference verifyMessage check. The RETR copy failed because POP3 appended a CRLF to the signed body. A message signed with a final CRLF passed both checks. interop/agent/verify.mjs:189–190 strips the difference. Canonicalize generated MIME before signing and verify the actual POP3 bytes and size. Preserve existing signatures when handling previously stored messages.

## Acceptance Criteria

Verify retrieved bytes and size for new text, multipart and dot-stuffed messages. Do not rewrite previously signed records.


## Notes

**2026-12-24T13:07:31Z**

Generated 8bit and multipart MIME now ends in CRLF before signing. POP3 STAT, LIST and RETR use the unstuffed octet count, including the required CRLF if legacy mail lacks it. That POP3 framing cannot be included in an existing signature, so previously signed records and HTTP raw bytes remain untouched. Tests check exact retrieval, the reference JS signature verifier, dot transparency, legacy storage and multipart. All five agent and six mail interop tests passed. Targeted VM and native tests passed 27/27 each with clean lint.
