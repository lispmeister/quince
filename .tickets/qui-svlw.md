---
id: qui-svlw
status: closed
deps: []
links: []
created: 2026-12-24T11:11:52Z
type: bug
priority: 1
assignee: lispmeister
---
# Avoid creating an account on invalid CLI commands

At 36af8e3 a mistyped command returns exit 2 after creating key files. Validate command and arity before storing or loading an identity.

## Acceptance Criteria

An unknown command, help request or missing arguments must leave a nonexistent root absent. A valid init still succeeds and preserves keys on restart. Document safe paths outside tracked content.


## Notes

**2026-12-24T11:14:18Z**

Unknown commands, help, incomplete arguments, invalid credentials and out-of-range ports leave the test root absent in interop/app/verify.mjs. The same release suite verifies repeated initialization preserves identity. Example data now lives under the ignored .quince directory.
