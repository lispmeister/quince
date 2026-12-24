---
id: qui-jtgc
status: in_progress
deps: []
links: []
created: 2026-12-24T10:51:19Z
type: task
priority: 1
assignee: lispmeister
---
# M10 — Expose local mail to agents over HTTP, SSE and POP3

Implement loopback-only agent integration for the Blood mailbox and queue. Require local authorization and serve durable messages via HTTP, SSE updates and POP3.

## Acceptance Criteria

Test authentication, listing, sending, retrieval, deletion, events, and persistence across restarts against the compiled application. Record reproducible full workspace and CI results.


## Notes

**2026-12-24T11:07:59Z**

Implemented quince_agent with token-authenticated HTTP/1.1 and POP3 on 127.0.0.1, durable mailbox access, signed allowed-contact enqueue, SSE updates, bounded replay and event filters. POP3 commits DELE on QUIT and escapes dot-only lines. Docs in agent/README.md. In an isolated copy with real app, delivery, mail, storage and dependencies, blood test quince_agent --engine vm and --engine native both pass 5/5, blood check and blood lint clean. Built blood build quince.main -o quince and ran node interop/agent/verify.mjs /path/to/quince. This verified real signed queue data, SMTP receipt from a second instance, both authentication paths, HTTP listing/raw/deletion, SSE/replay, restart, POP3 retrieval and deletion rollback/commit. Full workspace CI results pending parent integration.

**2026-12-24T11:10:13Z**

Real Linux native release passed HTTP, POP3 and SSE tests including delivery from another process, restart and retry queue access. Blood 0.0.22 workspace 207/207 VM and native. Awaiting cross-platform CI.
