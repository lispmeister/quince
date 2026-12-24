---
id: qui-shxg
status: closed
deps: []
links: []
created: 2026-12-24T15:30:07Z
type: bug
priority: 1
assignee: lispmeister
---
# Keep mail responsive during large authenticated HTTP file selection

A synchronous snapshot in HTTP stage or send stalls POP, SMTP, SSE and HTTP clients sharing the agent loop.

## Acceptance Criteria

Bound concurrent work, keep account locks short, keep the agent responsive during staging and cover with a regression.


## Notes

**2026-12-24T15:35:59Z**

Reproduced the stall on 32fd8df. Moved local file selection for HTTP stage and send to one scoped Blood worker, with one response per request, a busy 409, and shutdown join. Verified 14 agent tests in each engine, blood check, lint, release build, eight agent integration tests and both Python workflows. The 128 MiB test also passed three single-CPU runs. A disconnected request followed by service shutdown left exactly one queued job and transfer.
