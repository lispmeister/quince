---
id: qui-nwbp
status: in_progress
deps: []
links: []
created: 2026-12-25T08:02:31Z
type: task
priority: 2
assignee: lispmeister
---
# Pilot the native relay on a UDP-capable host

Prepare and test deployment of an explicitly pinned restricted relay for two approved endpoints using public HyperDHT.

## Acceptance Criteria

Verify public fallback on independent UDP host, including delivery between same NAT hosts. Record endpoint requirements and cleanup or ongoing service status.


## Notes

**2026-12-25T08:24:53Z**

Two slots tested on workstation in a temporary private pilot with relay-host. Public HyperDHT supplied discovery. Disposable Blood loopback mappings carried UDP to the pinned relay on the private Tailscale address, with both test keys explicitly granted. All seven sessions relayed, none direct. Two 20 MiB legs completed in 28348 and 18725 ms with revocation at 1 MiB and valid receipts. Both drivers exited 0. Stopped the relay and both mappings and removed the temporary identity. This verifies same-NAT fallback, but no independent public IPv4 host with inbound UDP 41501 through 41504 has been supplied. Public pilot remains pending.

**2026-12-25T08:27:01Z**

Added a two-slot systemd sample and pilot procedure. systemd-analyze verify passed with the local Quince executable path substituted. The service is packaged alongside the guide and requires an existing relay identity. No standing service was enabled.
