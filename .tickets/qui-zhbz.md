---
id: qui-zhbz
status: closed
deps: []
links: []
created: 2026-12-24T12:56:02Z
type: bug
priority: 3
assignee: lispmeister
---
# Unfold Subject headers for HTTP summaries

Review qui-a53p, finding 14 at 44303ab. 44303ab agent/routes.blood:14–31

Submit an SMTP message with the Subject split across a header and a whitespace-prefixed continuation. Both parts reached the raw mailbox. The HTTP summary displayed only the first part. Unfold header values when preparing summaries and retain the original signed MIME bytes.

## Acceptance Criteria

List and detail expose the complete folded subject. Original signed MIME stays unchanged.


## Notes

**2026-12-24T13:07:31Z**

HTTP summaries unfold space and tab continuations in a copy of the header section. Added a unit case with both forms and an SMTP-to-HTTP test for a folded UTF-8 Subject. The test checks both summaries, the folded original raw MIME and byte equality against the signed queue record. Both engines passed all 27 targeted tests and all 5 agent integration cases passed.
