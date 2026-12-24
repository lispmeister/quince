---
id: qui-lyz9
status: closed
deps: []
links: []
created: 2026-12-24T15:34:45Z
type: bug
priority: 1
assignee: lispmeister
---
# Respect grant changes between outbound SMTP turns

A sender revoked after DATA but before 354 still submitted the signed body.

## Acceptance Criteria

On revocation stop unsent data while preserving a final 250 and retaining blocked jobs.


## Notes

**2026-12-24T15:37:03Z**

The regression peer revokes before 354 and sees no mail. The blocked job remains. Revocation after submission preserves the final 250. Passed 7 SMTP client cases and 7 delivery probe cases.
