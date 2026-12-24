---
id: qui-1utg
status: closed
deps: []
links: []
created: 2026-12-24T13:19:49Z
type: bug
priority: 2
assignee: lispmeister
---
# Keep stock DHT fixtures firewalled during loopback bootstrap

At 7e9edaf the hosted macOS job 159460403878 reached stockPeer with a reachable loopback address even though the fixture requested a firewalled peer. The intended hole punch then cannot be verified.

## Acceptance Criteria

Keep the upstream peer in firewalled mode reliably. Preserve the remoteAddress and punch-port checks, verify both stock roles on local seeds, and rerun Linux and macOS CI.


## Notes

**2026-12-24T13:20:55Z**

Reproduced on Linux by delaying JS bootstrap query completion 8 ms while the real loopback NAT probe completed. 100 of 100 promoted with the default and zero with quickFirewall false. The fixture now also checks dht.firewalled before running both stock roles. All 20 maintained route tests passed with the original remote address, separate port and transfer assertions intact.
