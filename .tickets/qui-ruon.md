---
id: qui-ruon
status: open
deps: [qui-1acp]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port framed values

Own frames.blood and frames_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/frames/. Upstream v2.19.0 test.js groups 38 (framed). Use uint length and a bounded child reader. Test skipping unused frame bytes and rejecting short payloads.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.
