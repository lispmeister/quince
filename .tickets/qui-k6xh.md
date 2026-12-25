---
id: qui-k6xh
status: closed
deps: []
links: []
created: 2026-12-25T08:02:31Z
type: task
priority: 1
assignee: lispmeister
---
# Transfer and delivery resilience under faults

Add Blood integration coverage of crash, partial corruption, disk exhaustion, lost acknowledgements and concurrent work with a sustained test mode.

## Acceptance Criteria

Verify recovery, byte integrity, no duplicates or quota leaks, and demonstrate bounded soak. Support 24–72 h sustained tests.


## Notes

**2026-12-25T08:11:22Z**

Blood 0.0.22 private build with the new modes, blood check and blood lint passed. --faults passed twice in ~6 seconds. Latest SIGKILL hit both endpoints at 2,359,296 verified bytes. Duplicate mail preserved the inbox generation and progress. Recovery repaired a damaged first chunk, checked 64 MiB block by block and replayed the receipt with an unchanged publication. Lost ACKs use reconstructed checkpoints and real socket retries. Three concurrent 24 MiB pulls completed with six receipts and no retained parts or hash tables.

**2026-12-25T08:11:22Z**

Isolated Linux --disk-full passed twice in ~0.42 seconds. Confirmed ENOSPC in a 4 MiB tmpfs, outbound rollback, receiver recovery from 1,835,008 bytes, correct bytes and successful stage/cancel after removing the file. --soak 25 passed 24 signed messages, 4 attachments. --soak 31 passed 30 messages, 4 attachments. Missing namespace and out-of-range durations were rejected. e2e/FAULTS.md describes repeatable runs up to 259200 seconds. The 24–72 h runs were not executed.
