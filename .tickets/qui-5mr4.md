---
id: qui-5mr4
status: closed
deps: []
links: []
created: 2026-12-24T12:56:01Z
type: bug
priority: 1
assignee: lispmeister
---
# Scan queue metadata without blocking the account

Review qui-a53p, finding 01 at 44303ab. 44303ab storage/queue.blood:55–66

The queue scan locks the entire account and decodes every MIME body, even for jobs whose retry time is in the future. Listing 64 jobs with 6 MiB attachments took 423 ms and peaked at 546 MiB RSS on Linux. A concurrent contacts command failed after the lock budget in storage/files.blood:52–62. Starting run with this backlog also exited 1. A separate 120-job trial reproduced the shutdown. The supervisor stops every role on worker failure (app/supervisor.blood:57–58). Scan metadata under short locks, load one body per delivery and retry temporary lock contention.

## Acceptance Criteria

List and deliver one message at a time under a large backlog. Check bounded memory, contention retries, concurrent contacts and service startup.


## Notes

**2026-12-24T13:12:22Z**

Read 80-byte prefixes under short locks and load only the selected MIME. The 526 MiB Linux queue listed in about 4 ms with 14 MiB peak RSS and a successful concurrent contacts read. The service test covers a 96 MiB address space for listing, a 1.25 s account lock and delivery beside 40 deferred jobs.
