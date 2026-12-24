---
id: qui-u122
status: closed
deps: []
links: []
created: 2026-12-24T08:43:28Z
type: task
priority: 1
assignee: lispmeister
---
# Wave 2 — Build a Blood command-line adapter for uint interoperability

Own the Blood-only test consumer at interop/compact-encoding/runner/adapter. Read uint inputs and emit binary bytes and cursor evidence for the JS driver. Use a disposable workspace for development.

## Acceptance Criteria

Adapter builds on stable Blood against the shared codec API, reports malformed and truncated inputs as failures and documents invocation.

## Notes

**2026-12-24T08:46:04Z**

Blood 0.0.22 on Linux x86-64. In a disposable copy of the workspace with the real compact_encoding sources, blood test --engine vm and blood test --engine native each passed all 8 tests (4 adapter and 4 codec). blood check, blood lint and blood build uint_adapter.main succeeded. Compared the binary with all five reference/uint.json vectors and exact offsets. Every truncated prefix, trailing input, malformed argument and unsafe integer tested failed without stdout. Invocation is in interop/compact-encoding/runner/adapter/README.md.
