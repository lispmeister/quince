---
id: qui-a48z
status: closed
deps: []
links: []
created: 2026-12-24T12:56:01Z
type: bug
priority: 1
assignee: lispmeister
---
# Hold account ownership until surviving workers finish

Review qui-a53p, finding 02 at 44303ab. 44303ab app/supervisor.blood:38–55

Only the supervisor owns the account and delivery locks. They close on exec (storage/settings.blood:55–64). End the supervisor during the sender's mapping sample with one silent and one working seed, then restart using the working seed. The new worker delivered and archived the job. After removal from the inbox, the old worker delivered it again. It checks parent status before starting work (app/rendezvous.blood:166–174). In a second trial an old incoming worker withdrew a replacement registration during shutdown (lines 249–254). Require worker-held locks through transmission, archival and withdrawal. Test immediate restart with both roles still in flight.

## Acceptance Criteria

Killing the parent must not permit concurrent outbox delivery or withdrawal of a newer registration. Add a restart regression.


## Notes

**2026-12-24T13:12:22Z**

Worker-held service and delivery locks outlive the parent. After SIGKILL during an outbound mapping sample, immediate restart, reconfiguration and manual flush fail until the old workers finish. Restart then succeeds with one stored copy and an empty queue.
