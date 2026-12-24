---
id: qui-z8a8
status: in_progress
deps: []
links: []
created: 2026-12-24T07:44:28Z
type: chore
priority: 2
assignee: lispmeister
---
# Migrate Quince issue tracking from Beads to tk

Recover existing issue IDs and history, reconcile with the original Dolt export, and verify the tracked tickets.

## Acceptance Criteria

All exported issues and their relationships have been checked against the Git-tracked tickets.


## Notes

**2026-12-24T07:45:02Z**

Recovered 12 IDs from Git and BLOOD-HANDOVER.md. Ten commits indicate completed work and the handover mentions two more issues. Dates reflect source commits. Original metadata, dependencies, comments and unreferenced issues remain unverified. Import the original export in a temporary directory and reconcile by ID before starting M1.
