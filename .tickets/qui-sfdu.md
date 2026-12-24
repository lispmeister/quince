---
id: qui-sfdu
status: closed
deps: []
links: []
created: 2026-12-24T20:46:09Z
type: bug
priority: 3
assignee: lispmeister
---
# T02 Match the exact test message and reply in the shell harness

Resolve T02 from qui-1vmv in docs/code-review-71aa396.md. Match the exact test message and reply in the shell harness.

## Acceptance Criteria

Validate round-trip IDs and fail on wrong reply sets.


## Notes

**2026-12-24T20:57:03Z**

The harness resolves the received raw message by its send ID and compares its Message-ID. A direct reply must be the sole result, matching both IDs and the parent. Synthetic HTTP tests reject spoofed headers, unrelated replies, extra entries, incorrect counts and wrong parents. Both real checks passed on a private HyperDHT testnet.
