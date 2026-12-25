---
id: qui-nu5j
status: closed
deps: []
links: []
created: 2026-12-25T14:03:15Z
type: task
priority: 1
assignee: lispmeister
---
# Verify both forwarded Quince relay slots from an external Blood peer

Exercise a preconfigured, operator-pinned two-slot relay using only fresh disposable keys. Confirm the full UDP path from outside the LAN, including encrypted traffic on both slots.

## Acceptance Criteria

An opt-in Blood check verifies the relay identity, overlaps two independent encrypted pairs through the four chosen ports and compares exact application payloads. Test on loopback and an external VM. Do not retain client keys or grant public fixture identities.


## Notes

**2026-12-25T14:16:10Z**

The opt-in --relay-wan driver checked separate encrypted payloads both ways on two simultaneous pairs. Passed on loopback, from the disposable VM to the forwarded IPv4 (146 and 142 packets), and from the LAN to the same public endpoint (104 packets per slot). Exit 0 each time. Revoked all four grants after each run. Invalid pin format, private address, port overflow and malformed configuration were rejected.

**2026-12-25T14:19:22Z**

Repeated --relay-wan from the external VM against the installed unprivileged user service with a new relay identity. Both encrypted pairs passed (140 and 132 packets), driver exit 0. All four grants removed. Final ARM64 and VM binaries passed --relay-pool. Blood check and lint passed and each engine passed 291 tests. The 64 MiB driver passed.

**2026-12-25T14:28:42Z**

Stopped the installed relay after the signed-mail and file trials. Confirmed no contacts or delegates, no UDP sockets on the pilot ports and no boot enablement. Deleted the disposable VM and verified an empty named listing from exe.dev.
