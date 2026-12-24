---
id: qui-un2o
status: closed
deps: [qui-9tuc, qui-dm02, qui-shxg, qui-kd4e, qui-9d9d]
links: []
created: 2026-12-24T15:20:25Z
type: task
priority: 1
assignee: lispmeister
---
# M11 · Review file recovery, authorization and bounds independently

Audit integrated wire, checkpoint, local staging and scheduling in the native client.

## Acceptance Criteria

Independent findings recorded with reproductions and resolved blockers covered by regression tests.


## Notes

**2026-12-24T15:31:34Z**

Five review findings tracked under qui-dm02 (recovery of grant snapshots), qui-9d9d (slow chunk deadlines and stale sender status), qui-shxg (blocking HTTP staging) and qui-kd4e (terminal state retention and recurring scans).

**2026-12-24T15:41:33Z**

Verified all five findings with the integrated release build. Grant cleanup covers SIGKILL and expiry under a concurrent worker. HTTP selection keeps POP and ordinary mail responsive. Replayed receipt, 32 kB/s resume and terminal cleanup passed alongside the supervised restart.
