---
id: qui-pnkk
status: closed
deps: []
links: []
created: 2026-12-24T12:12:50Z
type: task
priority: 1
assignee: lispmeister
---
# P2 — Keep a native blind relay available for subsequent messages

Extend the single-pair verification command with a persistent relay mode that reuses its listening ports, resets pairing state after each session and refreshes authorization between sessions.

## Acceptance Criteria

The same running relay delivers signed mail in both directions across a blocked direct path with fresh authenticated control and pairing sessions. Single-pair and JS interop remain covered.


## Notes

**2026-12-24T12:17:45Z**

Added relay-serve with sequential sessions, refreshed authorization and reuse of the originally bound ports. The Linux namespace lab passed all five automated routes. A persistent native relay carried mail in both directions across a blocked path without restarting either account or the relay. The one-pair command still passed one-way and randomized mapping cases. Stock blind-relay 1.4.0 passed both directions with fresh credentials.
