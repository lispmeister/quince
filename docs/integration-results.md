# Quince integration results, 25 December 2026

These tests use Blood-built Quince executables, disposable accounts and
synthetic data. Public trials used the existing public HyperDHT network.
No Quince-operated DHT server was required. Direct tests used no relay.
The optional Quince relay carries encrypted traffic after discovery.

## File delivery on real networks

Every entry below is a round trip. The first receiver revoked its grant
after 1 MiB, stopped, restarted, checked the blocked checkpoint, granted
access again and sent concurrent mail. Both endpoints checked signed
SMTP and POP3 offers, received bytes, receipts and snapshot cleanup.
Each pair exited successfully. Durations run from SMTP staging through
sender confirmation, including the deliberate interruption on the first
leg. The file stayed out of MIME.

| Hosts and path | Per leg | First leg | Return |
| --- | ---: | ---: | ---: |
| exe.dev to workstation, previous native release, direct | 20 MiB | 122.141 s | 99.133 s |
| exe.dev to workstation, negotiated ranges, direct | 20 MiB | 80.727 s | 61.512 s |
| workstation to exe.dev, automatic SSH pairing, direct | 8 MiB | 36.074 s | 28.806 s |
| relay-host (Linux ARM64) to exe.dev (Linux x86-64), direct | 8 MiB | 37.110 s | 31.320 s |
| relay-host to workstation behind the same NAT, private relay | 20 MiB | 28.348 s | 18.725 s |
| exe.dev to workstation, Blood 0.0.23, direct | 20 MiB | 92.011 s | 69.936 s |
| workstation to relay-host behind the same NAT, forwarded public IPv4 relay | 20 MiB | 53.085 s | 264.041 s |
| Two accounts on one exe.dev VM, forwarded relay on relay-host | 4 MiB | 275.068 s | 136.443 s |

The first two 20 MiB Internet trials used the same hosts and driver. They
are individual observations on a variable network. The previous binary
was built at `4b07d0b` and matched its release receipt. Both versions used
Blood 0.0.22. The new capability, `QFILE-RANGE/4`, reduces the number
of request round trips. It groups up to four contiguous missing chunks
and retains per-chunk verification and durable writes. A peer advertising
only QFILE/1 continues to use one chunk per request.

The private pilot used two relay slots with grants for exactly the two
test identities. The peers discovered one another through public HyperDHT.
Temporary Blood-built fixtures mapped the clients' pinned loopback UDP
ports to the relay over the private Tailscale network. All seven sessions
used the relay. The supervisor logs reported zero direct sessions. This
timing includes local network traffic and cannot predict performance on
a public VPS. The relay and mappings were stopped and the relay identity
retired. A later test used the router's public IPv4 forwards as described
below.

Normal shutdown requested withdrawal. Two withdrawal attempts went
unconfirmed during these public runs. Disposable registrations may
remain cached until expiry. The exe.dev VM was removed and its absence
verified. [Reproduce the two-host test](../e2e/WAN.md).

## Forwarded UDP pilot

The [two-slot relay check](relay-pilot.md#verify-four-forwarded-udp-ports)
ran from a disposable Linux x86-64 VM outside the LAN. Both encrypted
pairs had to be live together before exchanging distinct payloads in
both directions through UDP 41501 through 41504 on relay-host (Linux ARM64).
It passed externally and from inside the LAN using the same public IPv4.
The latter confirms NAT loopback on this router. A separate one-shot
listener on UDP 41500 received signed mail from the VM.

Public HyperDHT discovery was tested separately. The first direct mail
exchange between relay-host and the VM timed out on the reply. A fresh pair
passed both directions. The direct 20 MiB round trip between workstation
and the VM used 24 direct sessions and no relay sessions.

For the same-NAT test, both clients pinned the public IPv4 and relay key.
They used the existing public HyperDHT network and fell back to the
forwarded relay without a private tunnel. The return stalled at 9 MiB,
then resumed automatically. Both drivers exited successfully. The relay
passed another external two-slot check during the pause. The slow return
shows why the earlier private test cannot predict delivery latency.

Two more disposable accounts on the same external VM exercised fallback
across the Internet in both directions. The original 8 MiB test received
the first receipt in 467.818 s. Its shared 620-second deadline expired
after 3 MiB of the return. The [driver](../e2e/WAN.md) now starts a new
bounded deadline for the return after verifying the first leg.

A fresh 4 MiB trial passed with 13 relayed sessions and zero direct
sessions. The first receipt included the deliberate 1 MiB interruption
and restart. Both accounts shared a VM, so each leg crossed the Internet
twice through the residential relay. These timings include connection
retries and do not estimate direct throughput. The original 8 MiB test
was not repeated at that size.

All temporary grants were removed. The installed relay was stopped with
automatic startup disabled. No sockets remained on UDP 41500 through
41504. The disposable VM was deleted and its absence verified.

## Controlled network timings

The [slow relay regression](../e2e/README.md#isolated-linux-network-lab)
uses a separate 4 MiB workload with 110 ms delay and 280 kbit/s at each
router's WAN egress. The previous build missed the 40-second mail deadline.
Allowing extra time for measurement showed 98.086 s for the concurrent
message and 233.251 s overall. The alpha candidate requests one chunk
before batching and resets retry delays on verified progress. The two
candidate runs took 5.525 and 5.693 s for the message, 207.101 and
205.993 s overall. All three completed runs used six relay sessions.
These are controlled observations. Real routers and discovery can add
delays that this isolated network does not reproduce.

Three samples per build and path on Linux x86-64 with 8 MiB per sample.
The [isolated lab](../e2e/README.md#isolated-linux-network-lab) uses
two NAT routers and a private bootstrap. For delayed paths netem adds
20 ms to each router's WAN egress. Loss is 0.1% independently on each
egress with fixed seeds. The relay path blocks direct UDP. All samples
include concurrent signed mail and a transfer receipt.

| Route | Previous median | Range median | Range median KiB/s | Range median concurrent mail |
| --- | ---: | ---: | ---: | ---: |
| Direct, unshaped | 1.876 s | 1.165 s | 7,031 | 317 ms |
| Direct, delayed | 9.261 s | 7.003 s | 1,169 | 646 ms |
| Direct, delayed with loss | 9.343 s | 7.505 s | 1,091 | 705 ms |
| Relay, delayed | 22.903 s | 17.745 s | 461 | 3,932 ms |

The driver reports elapsed milliseconds from the start of enqueue.
`enqueue_ms` includes the snapshot. `route_ms` ends at the first outbound
file session, including offer delivery and discovery. `first_ms` ends
at the first observed verified bytes. `total_ms` includes the receipt
and concurrent mail check. `KiB_s` is the payload divided by that total.
`mail_ms` measures the separate queued message until inbox visibility.
`mail_at_bytes` records verified progress then. Outbound session counts
include reconnects. Polling, scheduling, contention and cache state
affect all readings.

A separate sample writes and syncs 32 extents of 256 KiB in the same
temporary directory. Mean sync times varied from 2.089 to 7.746 ms
across the six runs. This isolates the data sync cost and excludes digest
checks, metadata and directory syncs. Avoid drawing a speed guarantee
from the table. On a subsequent run a transfer query hit the startup
lock timeout. A held-lock test reproduced it. After the fix, the same
four routes passed with one outbound session unshaped and two on each
delayed path. See [the defect log](../BUGS-FOUND-DURING-PORTING.log).

## Recovery and compatibility

| Test | Result |
| --- | --- |
| [Linux NAT and outages](../e2e/README.md#isolated-linux-network-lab) | Stable NAT direct, asymmetric, randomized and blocked mappings relayed. A 256 MiB pull resumed directly. Two 96 MiB transfers survived a killed relay and a changed IP with fresh NAT state. Both delivered mail queued offline. |
| [Crash and recovery](../e2e/FAULTS.md) | Killed both processes during a 64 MiB pull, replayed mail, damaged a verified chunk, recovered and replayed the receipt. Three concurrent 24 MiB files completed with six receipts. Lost acknowledgements were reproduced from saved state. |
| Disk exhaustion | A private 4 MiB tmpfs returned ENOSPC. Outgoing staging rolled back. An incoming transfer resumed from 1,835,008 bytes after freeing space. |
| [Relay pool](relay-pilot.md) | Two concurrent encrypted pairs, denial after revocation, reauthorization, port conflicts and reuse passed on Linux x86-64 and ARM64. |
| Native compatibility | Previous and current Quince binaries exchanged 20 MiB both ways over loopback. Another 20 MiB pair used Blood 0.0.21 and 0.0.22 builds of the same application. Blood 0.0.19 could not parse current sources. |
| [Soak](../e2e/FAULTS.md#sustained-loopback-delivery) | A 31-second smoke test delivered 30 messages and four files. A separate 24-hour run was started. No long-duration pass is claimed here. |
| Platform checks | Local Linux x86-64 and ARM64 runs passed. The macOS ARM64 job is configured in [CI](../.github/workflows/blood.yml). No macOS runner was available locally. |
