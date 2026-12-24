---
id: qui-ocnr
status: closed
deps: []
links: []
created: 2026-12-24T13:22:01Z
type: task
priority: 2
assignee: lispmeister
---
# Evaluate native Quince against the README user experience

Compare the completed Blood branch against the original application described in the README. Check existing workflows and user-visible differences from the perspective of a new and an existing account.

## Acceptance Criteria

Report which workflows work, which require different steps and which are missing, with evidence for setup, peers, messaging, client access, automation, privacy and migration. No feature changes.


## Notes

**2026-12-24T13:25:31Z**

Compared the README and source on 4d2cfaf. A private native seed and two accounts exercised all 23 HTTP reference table entries. Six have handlers, 17 returned 404 and the separate POST /api/peers example also returned 404. Tested extended send fields, raw MIME, seven unmatched filters, pagination, deletion, queue inspection and missing credentials. See BLOOD-README-COMPARISON.md for migration barriers, protocol and storage differences, omissions and recommended priorities. Recorded silent input handling in the porting log. This evaluation changes documentation only.
