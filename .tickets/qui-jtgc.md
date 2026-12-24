---
id: qui-jtgc
status: closed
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

**2026-12-24T11:18:36Z**

The fresh recursive checkout of 5d4db0c passed all 109 storage checks, six encrypted delivery cases and the HTTP, SSE and POP3 flow with a fresh process for each CLI command. The first Linux and macOS matrix passed the native application step on both platforms. Cross-platform evidence is also tracked under qui-0bm6.

**2026-12-24T11:20:14Z**

The expanded mail and agent job, including two public-key rendezvous cases, passed on Linux x86-64 and macOS ARM64 at 5d4db0c https://github.com/lispmeister/quince/actions/runs/51573213282. A later DHT socket test failure in that run is covered under qui-bziu.
