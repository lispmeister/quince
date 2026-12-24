---
id: qui-kd4e
status: closed
deps: []
links: []
created: 2026-12-24T15:30:07Z
type: bug
priority: 2
assignee: lispmeister
---
# Compact terminal transfer state and limit idle polling

Ended transfers retain large hash sidecars and the file service repeatedly enumerates all history.

## Acceptance Criteria

Retain receipt proof and listing, remove terminal sidecars and avoid repeated idle history scans. Test cancel and receipt cleanup.


## Notes

**2026-12-24T15:35:44Z**

238 store checks including 32 cancellations, retried receipt, large hash table cleanup and torn cleanup. The 64 MiB restart fixture passes at 28.2 MiB peak even after a high-RSS build shell.
