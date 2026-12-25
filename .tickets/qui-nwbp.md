---
id: qui-nwbp
status: closed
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

**2026-12-25T14:03:15Z**

Operator has added router forwarding. Confirmed the live LAN address and the supplied public IPv4 egress match. Preparing an explicitly approved, temporary two-slot relay on relay-host and verifying from a fresh external peer. No permanent firewall change or public DHT service is needed.

**2026-12-25T14:16:10Z**

Blood 0.0.23 on Linux x86-64 and ARM64. The VM sent signed synthetic mail to a one-shot listener on relay-host on forwarded UDP 41500. Both exited 0, the listener stopped and its grant was removed. Public HyperDHT --pair on ephemeral ports initially timed out on a reply (1/1). A fresh pair delivered signed mail both ways (0/0). The workstation to VM --pair-ssh 20 trial exited 0/0, with 24 direct and zero relay sessions, interruption at 1048576 bytes and both receipts. Operator chose to keep the separate relay stopped and disabled after testing.

**2026-12-25T14:24:32Z**

Automatic fallback through the public IPv4 forwards from workstation to relay-host behind the same NAT passed 20 MiB in both directions. Both drivers exited 0. First leg 53085 ms with policy stop and concurrent mail at 1048576 bytes. Return 264041 ms with a pause at 9437184 bytes followed by automatic recovery. Both receipts, signed POP3 offers, byte comparison and snapshot cleanup passed. Relay-host reported zero direct and six relayed outbound sessions across its restart. The relay journal showed ten corresponding forwards in both directions. Removed the two grants.

**2026-12-25T14:28:42Z**

Automatic fallback also passed over the Internet from two disposable accounts sharing the external VM, with all 13 outbound sessions relayed, zero direct. Each 4 MiB leg passed signed mail, byte and receipt checks. Interruption and concurrent mail at 1048576 bytes. Times 275068 and 136443 ms. Both drivers exited 0. Removed the final two grants. No project DHT node was used. Keep the four UDP mappings and update the numeric host on clients if the WAN IPv4 changes.

**2026-12-25T14:28:42Z**

Final state per operator. The temporary pilot was stopped and removed. On relay-host the separate user unit quince-relay.service is inactive and disabled. Verified zero restarts, no grants or delegations, no sockets on UDP 41500 through 41504. Verified the executable checksum, systemd unit and client snippet against the saved public identity. ~/projects/quince-relay contains the runbook and client settings. Disposable VM deletion verified with an empty result from ssh exe.dev ls --json for the exact created name.
