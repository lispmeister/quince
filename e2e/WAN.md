# Test file delivery on two networks

Use two hosts with different Internet connections. Build or copy the [Blood
binaries](README.md) for each host's architecture. To compare native
versions, use the same test driver source on both hosts and point each
driver at the Quince version under test. Record each binary's revision,
architecture and OS. The driver requires compatible Quince CLI, SMTP,
POP3 and QFILE support on both sides.

This check is opt-in. Public HyperDHT nodes can observe the disposable
keys and UDP mappings. Each driver creates a fresh temporary account
and synthetic file. Allow several times the payload size in temporary
space. Each host sends and receives the full file plus protocol overhead.

## Automatic pairing

Follow the [exe.dev setup and cleanup instructions](../README.md#test-features-on-exedev) or prepare another trusted SSH host with the two verified executables in `~/quince-test`. Use a hostname or SSH configuration alias that already works with batch mode and a trusted host key. Run locally once.

```sh
./quince-e2e ./quince --pair-ssh "$host" 20
```

SSH starts the remote driver and exchanges disposable public keys and test reports. Mail and file data go over Quince. Both drivers must pass. The remote account needs no local SSH credentials. Use the manual procedure for a pinned relay.

## Manual pairing

Run on both hosts with the same size, from 4 to 256 MiB per direction.
Omitting the size selects 20 MiB.

```sh
./quince-e2e ./quince --pair-files 20
```

Exchange **only** the printed disposable public keys through a trusted
channel. Enter the opposite key at each prompt. The drivers grant access
to each other and use public HyperDHT for discovery. The lower key
sends first. No additional coordination or file copy is needed.

1. The sender stages a deterministic file, submits it over authenticated
   SMTP and waits for the queue to mark it sent.
2. The receiver retrieves the signed MIME reference through POP3,
   revokes the grant after at least 1 MiB, checks that mail and resume
   are denied and stops its supervisor.
3. After restart the receiver checks the blocked transfer ID, verified
   byte count and absence of a published file. It restores access,
   resumes and sends a signed note. The sender checks that the note
   arrives before the outgoing transfer completes.
4. The receiver compares every byte and the original signed message
   after restart. It copies the verified file into its own media directory
   and sends it back through SMTP and QFILE. Both hosts check the
   received bytes, the POP3 message, completion receipts and cleanup
   of outgoing snapshots.

Let both commands finish. Require two `PASS` lines and two zero exit
statuses. Record each side's reported route counts, checkpoint and
transfer timings. Times include mail handling and the intentional restart
on the first leg. Each direction has a checkpoint deadline of 300 seconds
plus 40 seconds per MiB. The return budget starts after the first delivery
is verified. If a small file finishes before interruption, rerun with
a larger size. Normal shutdown requests withdrawal. Public records can
persist until expiry.

## Optional relay fallback

For a separate fallback trial, configure both drivers with the same
trusted [Quince blind relay](../app/README.md#automatic-relay-fallback).
Supply its pinned public key, reachable IPv4 address and two UDP ports.
Replace the example values below.

```sh
export QUINCE_TEST_RELAY='{"publicKey":"RELAY_PUBLIC_KEY","host":"192.0.2.1","port":41501,"ownerPort":41502}'
./quince-e2e ./quince --pair-files 20
```

Before entering either peer key, authorize both disposable public keys
on the relay and start `relay-serve`. The clients still use public
HyperDHT and try direct routes first. A nonzero relay session count
shows that fallback actually occurred. Remove the disposable grants
and stop the test relay after both drivers finish. Unset
`QUINCE_TEST_RELAY` before a direct-only trial.

## Private rehearsal

For an automated rehearsal, run one of these commands. The driver launches a disposable loopback seed, starts another driver and grants both keys. The second example uses a different Quince executable on the same host.

```sh
./quince-e2e ./quince --pair-local 20
QUINCE_TEST_OTHER=/path/to/other/quince ./quince-e2e ./quince --pair-local 20
```

To run the same sequence locally without public traffic, start a
[private bootstrap node](../app/README.md#host-a-private-bootstrap-node)
on loopback. Set `QUINCE_TEST_SEED_PORT` to its port for each driver.
Authorize both printed keys on that node before exchanging keys.
This setting is mutually exclusive with `QUINCE_TEST_RELAY`. A private
rehearsal covers transfer behavior only. Public discovery and real
network paths require a separate run.
