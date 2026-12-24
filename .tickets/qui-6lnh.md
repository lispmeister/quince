---
id: qui-6lnh
status: closed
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

## Notes

**2026-12-24T10:15:55Z**

Port cc8fccb63c4dffd170849c68e94bff24bfbcc5e8. Upstream groups 39–45. Isolated adapter matched v2.19.0 in both directions on 57 cases and rejected every truncated prefix. IPv6 expands to eight lowercase groups, ports use little-endian u16, endpoint arguments use family|host|port. The port validates bare IPv4 or pure hexadecimal IPv6 and rejects unknown family tags rather than treating every non-4 tag as IPv6. Standalone 61/61 tests and isolated adapter workspace 66/66 passed in default and native runs on Blood 0.0.22. Check and lint clean. Awaiting shared runner integration.

**2026-12-24T10:20:39Z**

Published in lispmeister/compact-encoding 8e04ce9973f8777db41554a65dc4cee6626f0ef6. Integrated revision 566882d passed 92 workspace tests on each Blood 0.0.22 engine, check, lint, adapter build, 48 upstream groups, seven reference tests and 73 cross-language tests.
