---
id: qui-ram5
status: closed
deps: []
links: []
created: 2026-12-24T12:56:01Z
type: bug
priority: 2
assignee: lispmeister
---
# Coordinate graceful shutdown on foreground process group signals

Review qui-a53p, finding 12 at 44303ab. 44303ab app/supervisor.blood:18–21,57–63

The children share the foreground process group. Sending SIGINT to the entire test service group, as with Ctrl+C, left its signed registration discoverable even though the supervisor exited 0. Signaling only the parent withdrew it. Isolate child groups or handle termination in every worker so the incoming worker can complete withdrawal before exit.

## Acceptance Criteria

After group SIGINT, verify workers finish, the supervisor exits cleanly and the seed no longer lists the peer.


## Notes

**2026-12-24T13:12:22Z**

Isolate worker process groups and signal shutdown through the existing liveness pipes. Sending SIGINT to the entire foreground service group exits cleanly and the seed no longer lists its registration.
