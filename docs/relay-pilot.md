# Run a Quince blind relay pilot

Use a relay when peers can discover one another through HyperDHT but cannot
open a direct UDP path between their networks. Both peers must be able to
reach the relay over UDP. The relay forwards encrypted packets and sees
client public keys, source addresses, traffic volume and timing. It does
not need a mailbox, message contents or attachment keys.

Keep the existing public HyperDHT bootstrap configuration. A Quince blind
relay provides fallback transport after discovery and authentication.
Running it does not operate a DHT bootstrap node, publish a relay service
to other HyperDHT users or change the default direct path. A missing route,
denied peer or network blocking all UDP still prevents delivery.

## Start with one pair

Choose a dedicated unprivileged user, private account directory and
reachable IPv4 host. Verify inbound UDP from a separate network before
depending on a VM for this role. SSH access alone does not establish
UDP reachability. Start with two ports and restrict incoming traffic
to the pilot networks where practical.

Initialize the relay account. Save the printed public key for the clients.
Set `ALICE` and `BOB` to the verified public keys of the participating
accounts. Grant each additional pilot participant individually.

```sh
./quince ./relay-account init
./quince ./relay-account allow "$ALICE"
./quince ./relay-account allow "$BOB"
./quince ./relay-account relay-serve 0.0.0.0 41501 41502
```

The example binds all IPv4 interfaces. Substitute a specific local address
to narrow the bind. Expect `41501 41502` on stdout when ready. Either port
can be zero for local testing, in which case the relay reports and reuses
the selected ports. Keep the ports fixed across restarts for deployed peers.
Keep the relay identity private and distribute only its public key.

Stop the account services before changing configuration. On each peer,
merge the following object into the existing configuration, replacing
`PUBLIC_KEY` and `REACHABLE_IPV4` with the relay's verified key and
reachable numeric address. Preserve existing settings when using
`quince ROOT configure FILE`, which replaces the complete configuration.
Restart the account services with `quince ROOT run`.

```json
{
  "relay": {
    "publicKey": "PUBLIC_KEY",
    "host": "REACHABLE_IPV4",
    "port": 41501,
    "ownerPort": 41502
  }
}
```

A public DHT client requires a public relay address. The local test
exception permits `127.0.0.1` with distinct pinned ports on the same host.
The relay verifies each new connection against its grants. The two
mailboxes still have to grant each other access. Use
`quince ./relay-account disallow KEY` to deny new connections. Stop the
relay to terminate existing sessions immediately.

## Serve several pairs

The optional final argument to `relay-serve IP PORT OWNER_PORT [SLOTS]`
sets a maximum of 1 to 16 simultaneous pairs. Omission selects one pair.
For four pairs, allow UDP 41501 through 41508, stop the previous process
and start the service with four slots.

```sh
./quince ./relay-account relay-serve 0.0.0.0 41501 41502 4
```

Expect `41501 41502 4` after all eight ports bind. Multi-slot pools need
nonzero base ports. Slot number `i`, starting at zero, uses `port + 2*i`
and `ownerPort + 2*i`. Quince rejects overlapping ranges and port numbers
above 65535. A busy port fails startup without a readiness line.

Set `"slots": 4` **inside** the `relay` object on both peers. Keep the base
ports as above. Each new authenticated handshake supplies a fresh pairing
token. Both sides use the same token to choose a slot without accepting
a relay address or alternate key from a peer. The token owner connects
to the owner port. The other party uses its companion port.

Capacity is an upper bound. Independent pairs can select the same slot
even when other slots are free. The relay requires matching tokens and
distinct authorized keys. A collision can delay both attempts. Queued
work retries with a fresh handshake and slot selection. For predictable
separation between two groups, configure one group with ports 41501 and
41502 and the other with 41503 and 41504, omitting `slots` on all
clients. Both groups still share one relay identity and grant list.

Each slot gets a 60-second pairing and forwarding budget from the first
accepted connection. It reopens its two ports with fresh pairing state
after closure or timeout. Use a supervisor to restart on fatal listener
or account errors. Track readiness, `forwarded` packet counts, client
route reports and pending queues. Verify final delivery or file contents
at the endpoints. Keep pairing tokens, private keys and mail out of logs.

## Check the service

Build both binaries as described in the [Blood test driver](../e2e/README.md).
The following test runs on loopback with disposable accounts and fresh
keys. It requires no public network, namespaces or elevated access.

```sh
./quince-e2e ./quince --relay-pool
```

The driver checks a partial bind failure, holds two authenticated pairs
open together, verifies a distinct encrypted payload in each direction,
revokes a key and checks rejection on both slots. It grants the key again
and repeats the exchange on the same ports. Use the
[isolated Linux network lab](../e2e/README.md#isolated-linux-network-lab)
to exercise automatic fallback and resumption. For a live pilot, verify
that two independent external clients report the expected route and
confirm delivery before leaving any service running.

## Verify four forwarded UDP ports

For a two-slot pilot, forward each public UDP port 41501 through 41504 to
the **same port** on the relay's reserved LAN address. A separate mailbox
listener can use a fixed `udpPort` such as 41500. The relay needs no
mailbox listener. Keep HTTP, SMTP and POP3 on loopback.

Use an authorized client outside the LAN, for example a disposable
[exe.dev VM](../e2e/WAN.md#automatic-pairing). Use the same relay
address and public key you plan to pin on clients. Replace both placeholders.

```sh
export QUINCE_TEST_RELAY='{"host":"PUBLIC_IPV4","publicKey":"RELAY_PUBLIC_KEY","port":41501,"ownerPort":41502,"slots":2}'
./quince-e2e ./quince --relay-wan
```

The driver prints four disposable public keys. Verify and grant each with
`quince RELAY_ROOT allow KEY` on the relay host. Enter `ready` at the
driver prompt. It must open two simultaneous encrypted pairs and verify
distinct bytes in both directions. The check connects to the configured
relay without using public HyperDHT, so a direct path cannot mask a broken
forward. Revoke all four test keys with `quince RELAY_ROOT disallow KEY`
on completion or failure.

Repeat from inside the LAN using the same public address to test NAT
loopback. Test normal discovery and relay fallback separately with
[`--pair-files`](../e2e/WAN.md#optional-relay-fallback). If the public
address changes, update the numeric relay address on both clients.

## Two-slot Linux pilot

The [sample systemd unit](quince-relay.service) uses UDP 41501 through
41504, a dedicated system user and group named `quince-relay`, and the
verified binary at `/usr/local/bin/quince`. Use a host with a stable
public IPv4 address and fixed inbound UDP forwarding. A test peer with
outbound UDP and SSH alone cannot establish that the relay is reachable.

Create the service user and group without login access. Use an empty
state directory for the first deployment. Configure the host and provider
firewalls for the four UDP ports, restricted to the test networks where
possible. The sample binds all IPv4 interfaces. Set a specific bind address
in the unit if needed. From the directory containing the unit, initialize
the service account as root.

```sh
install -d -o quince-relay -g quince-relay -m 0700 /var/lib/quince-relay
runuser -u quince-relay -- /usr/local/bin/quince /var/lib/quince-relay init
```

Set both clients to the public address, the key from `init`, the base ports
and `"slots":2`. Start [`--pair-files`](../e2e/WAN.md#optional-relay-fallback)
on both hosts. Pause at the key prompts and set `ALICE` and `BOB` on
the relay host to the verified disposable public keys. Then run as root.

```sh
runuser -u quince-relay -- /usr/local/bin/quince /var/lib/quince-relay allow "$ALICE"
runuser -u quince-relay -- /usr/local/bin/quince /var/lib/quince-relay allow "$BOB"
install -m 0644 quince-relay.service /etc/systemd/system/
systemctl daemon-reload
systemctl start quince-relay
journalctl -u quince-relay -n 10
```

Check for `41501 41502 2` in the journal. Exchange peer keys at the
prompts only after the relay is ready. Both clients
must finish with valid receipts. Verify that at least one route actually
used the relay and correlate it with the forwarded packet counts.
If both paths are direct, repeat with two peers that cannot reach each
other directly but can both reach the relay. For instance, place both
peers behind the same NAT and the relay on a separate network. A relay
inside that NAT needs working loopback to its forwarded public address.

End the pilot with `systemctl stop quince-relay`, revoke the temporary
grants using `disallow` under the same service account and close the
firewall ports. The commands above leave automatic startup disabled.
Retire the disposable identity when the test ends. A persistent deployment
needs an explicit decision about availability, key backup and the
bandwidth budget for forwarded traffic.
