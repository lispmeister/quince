---
id: qui-o5p5
status: closed
deps: [qui-9tuc, qui-tgwk, qui-yrgp, qui-zdy8, qui-832d, qui-h1c7, qui-lyz9, qui-ciy9, qui-14wr, qui-tuu1, qui-un2o, qui-s7r6]
links: []
created: 2026-12-24T14:54:09Z
type: task
priority: 1
assignee: lispmeister
---
# M14 · Review cross-feature behavior and resolve regressions

Review authorization, recovery and resource bounds independently.

## Acceptance Criteria

Record independent findings and regression evidence for resolved blockers.


## Notes

**2026-12-24T15:44:36Z**

Separate functional reviews of peer grants and mail flows at 0548373, plus M11 storage and streaming review. Fixed all findings including revocation before SMTP 354, missed presence withdrawal, stale manual/file contacts, continued MIME filenames, stale cache rebuilds and URL-encoded event filters. Integrated 44a1f37 passed 9 agent, 7 client and 6 file scenarios, 4 workflows, peering and directory. 1 GiB verified after SIGKILL, two messages completed during recovery, 28.6 MiB peak child RSS.
