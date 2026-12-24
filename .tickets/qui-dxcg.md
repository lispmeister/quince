---
id: qui-dxcg
status: closed
deps: [qui-og7o]
links: []
created: 2026-12-24T10:44:04Z
type: task
priority: 1
assignee: lispmeister
---
# M7 — Verify NAT traversal in an isolated two-router lab

Construct a repeatable, host-isolated IPv4 UDP lab with two separate private networks, two NAT gateways and a shared local rendezvous network. Demonstrate the restrictions and coordinated hole punching with Blood endpoints.

## Acceptance Criteria

Keep all topology changes in disposable unprivileged user/network namespaces. Check unsolicited packets fail first, then bilateral UDP delivery over learned mappings. Provide a driver to run a native peer on each side and clean up, reporting environment limitations.


## Notes

**2026-12-24T10:49:59Z**

Real two-router Linux lab verified in unprivileged user, PID, mount and network namespaces. interop/nat/run.sh built nat_peer.main and passed, with 20/20 additional runs using a prebuilt peer. Randomized SNAT ports in 10000–19999, UDP tuple-specific nftables drop counters for unsolicited ingress on both gateways, then a confirmed one-sided probe drop at gateway 2. A local fixture relayed Noise IK only. Both native peers then authenticated 32768 bytes of direct SecretStream over UDX through the same UDP sockets and verified graceful shutdown. No public bootstrap, host links or external routes. HyperDHT helper targets stable IPv4 mappings exclusively. blood test hyperdht --engine vm and --engine native each passed 6/6 in a b3b9a63-based workspace. blood check and blood lint passed. Awaiting parent integration.

**2026-12-24T10:55:44Z**

Published b228b94 in hyperdht. The integrated lab passed on 24 December using two namespace-isolated gateways and the released Blood 0.0.22 toolchain. CI runs this lab when unprivileged user and network namespaces and nftables are available.
