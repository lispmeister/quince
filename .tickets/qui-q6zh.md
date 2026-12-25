---
id: qui-q6zh
status: closed
deps: []
links: []
created: 2026-12-25T08:02:31Z
type: task
priority: 1
assignee: lispmeister
---
# Bounded concurrent native blind relay

Provide multi-client fallback service compatible with existing relay-serve. Keep public HyperDHT independent and enforce peer grants.

## Acceptance Criteria

Two active pairs overlap, no traffic crosses between unrelated pairs, service can be reused. Include Blood tests and deployment guidance.


## Notes

**2026-12-25T08:13:03Z**

Implemented opt-in relay-serve IP PORT OWNER_PORT [SLOTS] and matching relay.slots (default 1, max 16). Both peers derive the same port pair from a fresh authenticated token. Each slot independently checks grants, resets state and rebinds. Queue retries cover slot collisions. Added docs/relay-pilot.md and a Blood-only --relay-pool driver. Verified blood check, lint, five app tests on VM and native, release builds, two simultaneous loopback pairs with distinct exact encrypted payloads, bind failure, live revocation and reuse (including single CPU). Also verified all 16 slots bind on one CPU. In a separate build with the isolated --nat driver set to two slots, stable NAT went direct, one-way, random and blocked paths relayed, and a 256 MiB transfer verified after resuming directly from byte 62128128. No VM, public traffic, dependency changes or external publication needed for this test.

**2026-12-25T08:13:09Z**

Clarification: e2e/package.blood now imports the existing pinned blind_relay package directly. No submodule contents, URLs or pins changed.
