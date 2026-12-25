---
id: qui-zhq3
status: in_progress
deps: []
links: []
created: 2026-12-25T14:43:46Z
type: task
priority: 1
assignee: lispmeister
---
# Complete baseline and frozen native 24-hour soaks

Keep the earlier loopback run independent from a new test with the candidate. Verify final exit and mail, file and receipt counts.

## Acceptance Criteria

Record each final status and duration with the actual binary hashes. Investigate any failure before claiming a long-run pass.


## Notes

**2026-12-25T14:48:20Z**

The original 24-hour soak began on 2026-12-25 at 08:14:42 UTC using the earlier Blood 0.0.22 range build. A second isolated 86400-second soak began at 14:43:57 UTC on the frozen Blood 0.0.23 archive, binary SHA-256 7494758814ad7ac31c14589c60b410d88a6d210c72d6b9bda1c5d541483509bb. Both reported progress. Neither is counted as a pass until its final status is collected.

**2026-12-25T14:53:53Z**

The transfer-scheduling fix changes the binary under test. Started an additional independent 24-hour soak with the Ubuntu-compatible corrected build (SHA-256 bec7228c6648b787524850a82f0805768cf74defc4f7fa72d4d74eb3a6026bbb). Retained both earlier runs as baselines.
