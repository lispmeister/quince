# Quince end-to-end tests

Compile both the application and its test driver with Blood. Run the following from the repository root with the pinned submodules checked out.

```sh
git submodule update --init --recursive
blood build quince.main --release -o ./quince
blood build quince_e2e.main -o ./quince-e2e
./quince-e2e ./quince
```

The driver launches the executable with a temporary home and an empty `PATH`. It talks to the CLI and real sockets. The default tests use loopback and create disposable accounts, a private seed and a directory. They require no public service. The [release workflow](../release/README.md) runs this driver against the exact bytes it packages.

## Local coverage

- Authenticated SMTP submission, signed mail, HTTP replies, threaded search before and after indexing, POP3 retrieval, rollback on disconnect while another sender delivers, deletion on QUIT and filtered event replay
- Offline delivery, retries, remote rejection, signed introductions, mutual grants, delegation, aliases and revocation
- Directory and delivery workers under lock contention, cancellation during a disconnect and recovery of copied publication checkpoints
- A separate 256 MiB attachment by default. The sender's source changes after enqueue. The test revokes access partway through, restarts both services, checks the blocked checkpoint, restores access and verifies every byte, the original signed mail and snapshot cleanup.

Pass a size from 64 to 4096 MiB as the second argument. Allow several times that space in the temporary directory for the original, snapshot and received file. The Linux release job uses `1024`. Small runs such as `64` check concurrent forward mail and delivery of the reply. A short transfer can finish within the puller's three-second session before the reply gets the same connection lock. Runs of 256 MiB or more require both messages to arrive before completion.

The following checks also stay on loopback. Append the arguments in the table to `./quince-e2e ./quince`. The disk test also needs the mount namespace shown in its guide.

| Arguments | Coverage |
| --- | --- |
| [`--pair-local 20`](WAN.md) | Two drivers, staged SMTP, signed POP3 offers, 20 MiB each way, revocation, restart, receipts and optional mixed builds |
| [`--relay-pool`](../docs/relay-pilot.md) | Simultaneous relay clients, isolated encrypted streams, denial, port conflicts and reuse |
| [`--faults`](FAULTS.md) | Killed processes, replayed jobs and receipts, damaged chunks and three simultaneous senders |
| [`--soak 86400`](FAULTS.md) | One day of bidirectional mail and periodic files. Use 15 seconds for a smoke run or 259200 for three days. |
| [`--disk-full`](FAULTS.md#disk-exhaustion-on-linux) | Linux only. Use the linked mount namespace invocation to exercise outbound rollback, receiver recovery and storage reuse. |

## Isolated Linux network lab

The driver provisions two routers and two clients with Linux tools in fresh namespaces. It checks direct connections through stable NAT, relay fallback for one-way, randomized and blocked mappings, and a 256 MiB transfer that starts on a relay and resumes directly.

```sh
timeout --kill-after=5s 375s unshare --user --map-root-user --net --pid --fork \
  --mount-proc --kill-child "$PWD/quince-e2e" "$PWD/quince" --nat
```

This requires unprivileged user namespaces, `unshare`, `nsenter`, `ip`, `sysctl`, `nft` and `timeout`. The driver checks for PID 1, an isolated UID mapping and only a loopback interface before configuring the network. The CI job reports when the runner cannot provide the lab. Only Blood binaries perform application and protocol tests.

Use the same isolation for the following tests. Each command needs a fresh namespace.

```bash
lab=(timeout --kill-after=5s 1100s unshare --user --map-root-user --net --pid --fork
     --mount-proc --kill-child "$PWD/quince-e2e" "$PWD/quince")
"${lab[@]}" --outages
"${lab[@]}" --bench 8
"${lab[@]}" --slow-relay
```

`--outages` kills and restarts the only reachable relay. It then interrupts a direct transfer, changes the sending router's address and clears its mappings. Each 96 MiB transfer must continue automatically with its original ID, one offer, the queued mail, an exact file and a receipt.

`--bench` accepts 4–64 MiB and also needs `tc` with netem seed support. It measures unshaped direct, delayed direct, delayed direct with packet loss and delayed relay routes. See the [integration results and timing definitions](../docs/integration-results.md).

`--slow-relay` uses `tc` to delay both WAN egresses by 110 ms and limit
each to 280 kbit/s. A 4 MiB transfer must use the relay. The driver
enqueues a second message at the first verified chunk. It must arrive
within 40 seconds while the transfer is still incomplete. Expect a final
receipt, a byte comparison and a relay session count. Allow several minutes.

## External relay check

From outside the relay's LAN, use [`--relay-wan`](../docs/relay-pilot.md#verify-four-forwarded-udp-ports) to verify all four UDP forwards for a two-slot relay using disposable keys. This opt-in check requires the relay operator to grant the test keys. It does not publish identities on HyperDHT.

## Optional public HyperDHT checks

These commands contact third-party nodes over UDP. They are excluded from the default tests and CI. The driver uses Quince's [public configuration](../app/README.md#use-public-hyperdht) and needs no project-operated DHT nodes.

| Command | What it checks |
| --- | --- |
| `./quince-e2e ./quince --public` | Send PING and FIND_PEER with a random lookup target to the configured bootstrap endpoints. Require at least one valid reply of each kind. No account is announced. |
| `./quince-e2e ./quince --public-delivery` | Register two disposable accounts, send synthetic signed mail both ways and report the routes. A temporary pinned loopback blind relay can forward the encrypted sessions if direct UDP fails. Discovery and negotiation still use public HyperDHT. |
| `./quince-e2e ./quince --pair` | Run on each of two hosts. Exchange the printed disposable public keys through a trusted channel and enter the other key at each prompt. The drivers try direct delivery and a reply without a fallback relay. |
| [`./quince-e2e ./quince --pair-ssh HOST 20`](WAN.md) | Start a second driver on a prepared SSH host, exchange the test keys automatically and verify the full SMTP, POP3 and file workflow. Use `--pair-files 20` on both hosts for manual pairing or a pinned relay. |

Public delivery tests expose temporary public keys and observed UDP mappings. Normal shutdown requests withdrawal. Other nodes may retain records until expiry. Never enter private keys or credentials. Prefer separate Internet connections for `--pair`. Two machines behind the same NAT may discover each other and still time out if the router cannot route UDP back through its public address.

The former JavaScript and Python drivers are retired. The [Blood adapters](../interop/README.md) remain available for focused protocol checks. The [historical acceptance report](../docs/native-acceptance.md) records the earlier cross-language coverage.
