---
id: qui-kxdk
status: open
deps: [qui-ud9d]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port date encoding

Own dates.blood and dates_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/dates/. Upstream v2.19.0 test.js groups 36 (date). Represent signed Unix milliseconds, including values before the epoch.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.
