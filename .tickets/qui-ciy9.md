---
id: qui-ciy9
status: closed
deps: []
links: []
created: 2026-12-24T15:34:45Z
type: bug
priority: 2
assignee: lispmeister
---
# Retry missed presence changes and report authenticated contacts

Contended dialing dropped the final off notification. Manual and file contacts missed lastContact.

## Acceptance Criteria

Cover lock contention, restart, expiry and contact times for manual and file sessions.


## Notes

**2026-12-24T15:40:50Z**

Confirmed both findings at 0548373 and added deterministic loopback regressions. Track recent announced keys through restart for 90 s, stop upon withdrawal acknowledgement and retry locally contended updates and introductions on the next poll. Successful manual sends and file sessions refresh lastContact without advancing status age.

**2026-12-24T15:41:03Z**

Blood 0.0.22 release build passed interop/app/peering.py twice and all six interop/delivery/files.mjs tests. Eleven selected presence, introduction and QFILE tests passed on both VM and native. blood check --all-errors and blood lint passed.
