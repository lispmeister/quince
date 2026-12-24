---
id: qui-99kd
status: in_progress
deps: [qui-0qf3]
links: []
created: 2026-12-24T15:00:13Z
type: task
priority: 1
assignee: lispmeister
---
# M11 · Schedule independent transfer sessions

Connect QFILE/1 to incoming dispatch, manual pulls, the supervisor and routed workers.

## Acceptance Criteria

Exercise worker lifecycle and sliced direct pulls and confirm mail stays independently schedulable.


## Notes

**2026-12-24T15:08:22Z**

Integrated supervisor and dispatch in pilot build. Direct restart with 1 GiB passed (359137280 bytes durable, SHA-256 verified, 28.8 MiB peak child RSS on tmpfs). Five isolated gateway cases passed plus 256 MiB relay to direct verified resume with active mail at 59768832 bytes. Retesting slower disk storage after lock improvements.
