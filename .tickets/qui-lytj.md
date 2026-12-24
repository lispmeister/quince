---
id: qui-lytj
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 2
assignee: lispmeister
---
# N02 Restore verified media after account copies

Resolve N02 from qui-1vmv in docs/code-review-71aa396.md. Restore verified media after account copies.

## Acceptance Criteria

Restore validates the digest before updating stamps. Downloads and quota account for genuine copies and reject replacements.


## Notes

**2026-12-24T20:58:28Z**

Added transfers restore for a stopped account. Rebind the copied file only after checking size, digest and generation. A copied 13-byte file counts against quota both before and after validation. A same-size edit failed verification. Archival released the reservation.
