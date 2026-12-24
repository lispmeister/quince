---
id: qui-9tuc
status: closed
deps: [qui-gobe, qui-0zto, qui-88lk, qui-0qf3, qui-99kd]
links: []
created: 2026-12-24T14:54:09Z
type: task
priority: 1
assignee: lispmeister
---
# M11 · Integrate independent file routing and prove recovery

Integrate supervised transfer scheduling, direct and relay paths, negative and large fixtures.

## Acceptance Criteria

Prove interrupted 1 GiB resume, concurrent mail, fault handling and bounded memory per Plan 002 §5.


## Notes

**2026-12-24T15:16:51Z**

Blood 0.0.22 Linux integration, store 28c0fd7 plus final approval check. 1 GiB SHA-256 9b15ca6da22e7f5c6d07cf7df5547fb1a636b1297a838971e2f6a16f71c40de7 verified after both services were killed at 359137280 bytes, revoked, regranted and resumed. Mail at 361758720 bytes. 39.32 s, 28.5 MiB peak child RSS on tmpfs, eight new direct sessions including reverse mail and smaller files. 256 MiB relay to direct verified after revocation at 63438848 bytes with mail at 62914560. Five NAT scenarios passed twice. Five wire tests, 167 transfer and 116 base store process calls, 6 MIME and 7 delivery tests passed. Short-write injected using file size limit.

**2026-12-24T15:16:51Z**

Re-estimate after direct restart (~12 min from kickoff) and relayed transfer with mail (~16 min). M11 local acceptance took about 25 minutes with three contributors. Inspect independent review and hosted CI separately. Based on this progress, budget another 1–3 hours for M12–14 including CI and fixes. No change to public release or production safety scope.
