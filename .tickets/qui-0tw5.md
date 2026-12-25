---
id: qui-0tw5
status: closed
deps: []
links: []
created: 2026-12-25T14:16:35Z
type: bug
priority: 2
assignee: lispmeister
---
# Give each direction its own time budget on slow file routes

The public WAN file driver uses one absolute deadline for both directions. An 8 MiB outward leg through a residential relay took nearly eight minutes with a valid receipt and left barely two minutes for the identical return.

## Acceptance Criteria

Keep all receipt, restart, route and payload checks. Give the return an independent bounded transfer budget and exercise a public pinned relay round trip.


## Notes

**2026-12-25T14:19:22Z**

Original --pair-files 8 via relay-host between two VM accounts on one external NAT. Interruption at 1048576 bytes, first receipt in 467818 ms with exact payload and signed POP3 offer. The fixed 620-second shared limit expired with 3145728 bytes already verified on the return (both exit 1). Both grants removed. The test driver now resets the bounded deadline exactly once after the first delivery. Both peers passed a 4 MiB private rehearsal.

**2026-12-25T14:24:32Z**

New driver on both LAN hosts passed a 20 MiB two-leg transfer using the public relay endpoint (0/0). The return paused at 9 MiB and recovered without manual action. Two slots passed --relay-wan again during that interval.

**2026-12-25T14:28:42Z**

Public rerun with the updated Blood drivers and 4 MiB in each direction passed between two isolated accounts on the external VM, both exit 0. First receipt 275068 ms after a 1048576-byte interruption and signed concurrent mail. Return receipt 136443 ms. The two drivers reported 1+6 and 6 outbound relay sessions and no direct sessions. The original 8 MiB size was not repeated. Both test grants revoked. VM removed and absence verified.
