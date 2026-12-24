---
id: qui-wrzn
status: closed
deps: []
links: []
created: 2026-12-24T21:18:17Z
type: bug
priority: 2
assignee: lispmeister
---
# Stop peer test agents before tearing down their accounts

During verification of qui-oq0f, hosted Linux job 159713024403 failed with ENOTEMPTY in interop/store/peers.mjs. Its cleanup hook may remove directories while their agent processes still write to them.

## Acceptance Criteria

Stop and await all test-owned writers before directory removal. Stress the introduction and delegation suites and verify the hosted job.


## Notes

**2026-12-24T21:19:53Z**

One teardown hook stops and awaits the writers before removing the accounts. Eight consecutive full peer suites passed with zero temporary files left behind.
