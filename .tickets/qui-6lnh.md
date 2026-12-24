---
id: qui-6lnh
status: open
deps: [qui-ud9d]
links: []
created: 2026-12-24T08:46:20Z
type: task
priority: 1
assignee: lispmeister
---
# M1 — Port ports and IPv4 and IPv6 addresses

Own addresses.blood and addresses_tests.blood in compact-encoding on blood-port and family fixtures in interop/compact-encoding/addresses/. Upstream v2.19.0 test.js groups 39 (port), 40 (ipv4), 41 (ipv4 + port), 42 (ipv6), 43 (ipv6 + port), 44 (dual ip), 45 (dual ip + port). Include dual-family tags, textual normalization, network address lengths and port byte order.

## Acceptance Criteria

Translate each listed group. Check size, bytes, cursor and invalid inputs. Compare both directions with the pinned JS reference. Pass Blood VM and native tests, check and lint. Record the fork commit for integration by qui-1acp.
