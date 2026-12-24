---
id: qui-lzbq
status: closed
deps: []
links: []
created: 2026-12-24T11:41:08Z
type: task
priority: 1
assignee: lispmeister
---
# P0 — Complete key encoding and verify wire utilities

Implement z-base-32 key encoding, including upstream tests. Map and verify network encoding, bitfield and byte utility behavior needed by the protocol ports.

## Acceptance Criteria

Compare with locked JS packages on valid and malformed cases. Accept z32 keys in native interfaces and document canonical identity handling.


## Notes

**2026-12-24T11:48:39Z**

compact-encoding 1ce8eb9 pushed. z32 and bitfield tests passed both engines, check and lint clean. 372 JS wire fixtures and five native mail tests passed, including z32 and pear contact normalization.
