---
id: qui-9d9d
status: closed
deps: []
links: []
created: 2026-12-24T15:30:07Z
type: bug
priority: 1
assignee: lispmeister
---
# Refresh file deadlines on transfer progress and recover interrupted senders

An entire chunk shares a six second deadline even if encrypted bytes advance. A stopped sender remains active after death.

## Acceptance Criteria

Exercise a paced chunk, idle timeout, and sender-only restart with durable progress preserved.


## Notes

**2026-12-24T15:33:22Z**

Tested HyperDHT e222898 with six direct QFILE cases, including real stall then 32 kB/s resume, and sender-only restart in the supervised 64 MiB fixture. Blood check and lint clean.
