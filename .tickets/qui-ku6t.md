---
id: qui-ku6t
status: closed
deps: []
links: []
created: 2026-12-24T08:05:16Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Run the JavaScript suite and generate reference fixtures

Work in an isolated upstream v2.19.0 checkout at 3e126b262d07aee3c887668e175291d8ca1b50cb. Own interop/compact-encoding/reference/ in Quince. Accept an explicit reference checkout path.

## Acceptance Criteria

Record Node version, test command and results. Map all 48 upstream groups to codec families. Generate reproducible uint boundary fixtures including the 13-byte handover vector and a JS decoder for Blood output.

## Notes

**2026-12-24T08:09:20Z**

Verified compact-encoding v2.19.0 at 3e126b262d07aee3c887668e175291d8ca1b50cb on Linux x86-64, Node v26.15.1 and npm 11.17.0. Upstream npm test passed formatting, all 48 groups and 250 assertions. Repeated from a clean clone using b4a 1.7.5 as locked by Quince. The interop/compact-encoding/reference/README.md lists exact commands and all groups in verified order. Seven local tests passed, including byte-identical regeneration, decoding the 13-byte sequence and rejecting all 91 truncated prefixes. Blood cross-decoding follows in qui-ibem.
