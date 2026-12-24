---
id: qui-dm02
status: closed
deps: []
links: []
created: 2026-12-24T15:27:13Z
type: bug
priority: 1
assignee: lispmeister
---
# Recover interrupted selection and staged SMTP grant cleanup

M11 review found crash windows in grant removal before enqueue, snapshot creation before recording a batch, and expired grant cancellation.

## Acceptance Criteria

Prevent duplicate send and reclaim abandoned snapshots across all three failure boundaries. Test recovery without disturbing live submissions.


## Notes

**2026-12-24T15:36:19Z**

Persisted private batch intents before copying. Recovery holds the staging lock, checks queue, sent and cancelled receipts, and keeps expired grants until cancellation succeeds. SMTP final acceptance is serialized under the account lock. Added SIGKILL, concurrent selection, queue write limit, retry and replay fixtures to interop/agent/workflows.py.

**2026-12-24T15:41:06Z**

Verified on the integrated branch including asynchronous HTTP staging. Freeze concurrent processes outside the account lock so the test probes only the snapshot lock. Blood check and lint clean. 27 store/agent tests passed each VM and native, 238 QFILE + 116 storage checks, all 9 agent and 5 CLI scenarios, and all 4 Python workflows. Tracked the review teardown race separately in qui-s7r6.
