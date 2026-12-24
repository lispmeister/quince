---
id: qui-ulkh
status: closed
deps: []
links: []
created: 2026-12-24T12:56:01Z
type: bug
priority: 2
assignee: lispmeister
---
# Bound MIME lines for long text and multipart messages

Review qui-a53p, finding 10 at 44303ab. 44303ab mail/mime.blood:178–179,209–228

A CLI message with a 5,000-character line was accepted and delivered. Python poplib authenticated and reported STAT but failed RETR with "line too long". Both plain and multipart text use unwrapped 8bit data. Select a line-bounded MIME transfer encoding for long generated text before signing. Test the decoded text with a real POP3 client.

## Acceptance Criteria

A 5,000 character line survives CLI and POP3 retrieval. Verify decoded text and message sizes.


## Notes

**2026-12-24T13:07:31Z**

Generated text lines exceeding 998 octets select standard base64 in both top-level and multipart text. The common encoder wraps at 76 columns and counts expansion toward the signed size limit. Python 3.14 poplib and email parsed CLI deliveries containing a 5,000-character line both with and without a file, with matching unstuffed octets, exact text, file and valid JS signatures. Added 998/999-octet and Unicode boundary checks. Both Blood engines passed all 27 targeted tests, plus 5 agent and 6 codec loopback cases.
