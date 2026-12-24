---
id: qui-66yk
status: closed
deps: []
links: []
created: 2026-12-24T12:56:02Z
type: bug
priority: 2
assignee: lispmeister
---
# Validate nested configuration before alias resolution

Review qui-a53p, finding 13 at 44303ab. 44303ab app/settings.blood:47–75

Configure two different authorized keys under the same alias in the JSON peers object. Configuration succeeded and enqueue used the second key. The top-level duplicate check does not examine peers before map decoding. A misspelled ownerport in relay was also silently dropped. Reject duplicate aliases and unknown nested fields before replacing the previous config.

## Acceptance Criteria

Reject duplicate aliases and unknown or repeated fields on relay and bootstrap objects. Retain the previous settings on failure.


## Notes

**2026-12-24T13:12:22Z**

Check decoded field names before map decoding. Duplicate aliases including JSON escapes and unknown or repeated relay and bootstrap fields fail without altering the previous configuration.
