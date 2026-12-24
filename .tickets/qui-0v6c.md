---
id: qui-0v6c
status: closed
deps: [qui-8w1e]
links: []
created: 2026-12-24T10:39:18Z
type: task
priority: 1
assignee: lispmeister
---
# M5 — Bind DHT-RPC to a bounded UDP transaction loop

Add Blood IPv4 UDP lifecycle, request and response matching, timeouts, retransmission and incoming request delivery for the DHT-RPC library.

## Acceptance Criteria

Support local multiple endpoints per socket, match IDs and source endpoints, bound pending state, test retries and stale or malformed packets. Expose a reusable API for the HyperDHT node. Use only loopback for live tests.


## Notes

**2026-12-24T10:43:27Z**

Socket and transaction tests passed in an isolated dht_rpc workspace. blood test dht_rpc --engine vm and --engine native each passed 10/10, blood check passed, blood lint reported zero findings. An isolated native loopback probe passed 20/20 runs with three bound sockets. Two pending TIDs were sent to distinct destinations. Wrong-source replies were rejected, the valid reply settled one call, and the other retransmitted once at each simulated 1000, 2000 and 3000 ms before timing out at 4000 ms. A late reply was discarded. Socket work is capped at 256 concurrent requests and 32 retries/receives per poll. Upstream default retry cadence, caller-provided monotonic clock and TIDs. Waiting for routing and live JS interoperability integration.

**2026-12-24T10:52:22Z**

Published 379f52b and 417ffcd in dht-rpc. The three-socket integration probe also verifies explicit cancellation removes only the selected transaction.
