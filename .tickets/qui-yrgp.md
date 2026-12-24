---
id: qui-yrgp
status: closed
deps: [qui-88lk]
links: []
created: 2026-12-24T14:54:09Z
type: task
priority: 1
assignee: lispmeister
---
# M12 · Complete queue, event and mail client workflows

Add explicit cancellation, confirmed bulk action, replay reconciliation and ordinary SMTP and POP3 client tests.

## Acceptance Criteria

Prove stable delete, retry, events, MIME, both attachment modes, Unicode, dot transparency and restart.


## Notes

**2026-12-24T15:19:52Z**

Implemented queue status, retry, cancellation and confirmed bulk clear via CLI and HTTP. Per-job nonblocking locks exclude active attempts. Atomic retirement with restartable file cleanup leaves only an empty receipt. SSE tracks external workers, generation changes and terminal outcomes, using a fresh cursor at restart. Documented controls and reconciliation in agent/README.md.

**2026-12-24T15:19:52Z**

Linux, Blood 0.0.22. Both engines passed all 18 selected quince_store and quince_agent tests. Check, lint (0) and release build passed. Python interop/agent/workflows.py exercised queue, actual worker death, interrupted cleanup, replay overflow and restart, ordinary smtplib/poplib over private native peers, Unicode and dot lines, both file modes, raw byte equality, retries, stable numbers, RSET and QUIT. Existing Node agent, app, service and storage suites passed 7, 5, 5 and 116 checks respectively.
