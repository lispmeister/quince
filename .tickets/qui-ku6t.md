---
id: qui-ku6t
status: open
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
