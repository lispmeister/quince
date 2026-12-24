# Two-router IPv4 NAT lab

Run `interop/nat/run.sh` from the Quince checkout as an unprivileged user. The driver builds `nat_peer.main` in a temporary directory. To reuse an existing build, pass its path as the only argument. A successful run ends with both peers authenticating 32,768 bytes and exiting cleanly.

This Linux test needs Bash, Python 3, GNU core utilities, util-linux `unshare` and `nsenter`, iproute2 and nftables with JSON support. The kernel must allow unprivileged user, mount, PID and network namespaces, veth pairs, bridges, UDP connection tracking and nftables SNAT. The launcher reports exit 77 for missing tools or an unavailable namespace probe. Other setup or test failures exit nonzero. A 255-second timeout bounds the network phase. There is no privileged or public-network fallback.

## Topology

| Component | Private network | Shared test network |
| --- | --- | --- |
| Peer 1 | 10.71.1.2 port 30000 | Via gateway 1 |
| Gateway 1 | 10.71.1.1 | 192.0.2.2 |
| Peer 2 | 10.71.2.2 port 30000 | Via gateway 2 |
| Gateway 2 | 10.71.2.1 | 192.0.2.3 |
| Rendezvous | — | 192.0.2.1 port 41000 |

The bridge, rendezvous, two gateways and two peers occupy five new network namespaces. The launcher starts with only loopback, and all links are disposable veth pairs. Each peer has a route to the test network through its gateway. No namespace has an external uplink or default route. The runner stops child processes on exit. Exiting the private PID namespace also releases any remaining namespace holders.

## What the test proves

1. Each gateway translates outbound UDP to one randomly selected port in 10000–19999 for all destinations. The rendezvous records the actual source tuples and verifies both translations.
2. A second socket on the rendezvous host sends from port 41001. Both gateways must count a drop for that exact sender. The peer treats any unexpected inbound packet during setup as a failure.
3. The trusted local rendezvous exchanges ephemeral public keys and observed endpoints, then forwards the two Noise IK flights. Both native Blood peers verify the authenticated key and negotiated UDX settings.
4. Only peer 1 starts punching. Gateway 2 must count a separate drop for that peer's translated IP and port before the rendezvous releases peer 2 and closes. Each side sends the one-byte HyperDHT probe on its original UDP socket.
5. The same sockets carry SecretStream records directly over reliable UDX. Each peer compares the authenticated payload with the expected 32 KiB pattern, verifies graceful shutdown and reports its observed remote endpoint.

The reusable `hyperdht.punch_consistent` helper is limited to one authorized IPv4 address with a stable mapping. It tries up to ten times at one-second intervals. A probe proves reachability only. The lab uses a small fixture protocol for registration and Noise forwarding. The full service tests below add DHT discovery and fallback.

Verified on x86-64 Linux with Blood 0.0.22, Python 3.14, iproute2 7.3, nftables 1.1.7 and util-linux 2.42.4.

## End-to-end mail

Pass a native Quince executable as a second argument to reuse the two private networks for signed mail. The test reuses the observed stable mappings and port 30000, initializes independent disposable accounts, permits their public keys, starts the two peers and checks the durable message and receipt.

```sh
blood build nat_peer.main -o /tmp/nat-peer
blood build quince.main --release -o /tmp/quince
interop/nat/run.sh /tmp/nat-peer /tmp/quince
```

The full run also needs Node and the locked JS packages for two isolated
HyperDHT bootstrap nodes. In fresh accounts on the private networks it
starts two supervised native services and an authorized blind relay.
The sender queues by recipient key. The services receive no prearranged
peer UDP ports or pairing credentials. The lab checks the inbox signature
header, message ID, durable receipt, empty queue and selected route.

| Router behavior | Expected path |
| --- | --- |
| One-way incoming packet filter | Two-way confirmation fails, both peers choose the relay |
| Stable SNAT and established responses only | Direct encrypted UDX after authenticated punching |
| All peer traffic blocked | Signed delivery in both directions via one running native relay |
| Disjoint randomized SNAT port ranges per rendezvous destination | Relay after mapping classification |
| All peer traffic blocked, stock JavaScript relay | Signed delivery in both directions via one relay port |

The stable and blocked native cases use the native bootstrap node.
The other cases use two JavaScript seeds. The first four scenarios use
a native relay. The blocked case reverses sender and receiver without
restarting the relay or either account. The final scenario runs
`blind-relay` 1.4.0 with HyperDHT 6.29.0 on the isolated bridge. Its
firewall admits each test key only from the corresponding gateway.
The same supervised accounts send a message each way. The relay checks
that each receiver supplied the selected pairing token, that the two
deliveries used distinct tokens and that the paired UDX streams reused
the authenticated control endpoints. It checks traffic on both legs
and verifies that all control sessions close after delivery.

The checks use only the disposable IPv4 topology. No external traffic,
public DHT nodes or production credentials are involved.

### Changing routes with an active transfer

During the blocked native case the sender offers a 256 MiB file and
queues another message while the receiver is pulling over the relay.
The test checks the second delivery before the file completes, revokes
the receiver's grant, changes both gateways to stable mappings, and
verifies the durable byte count has stopped advancing. After a new grant
and resume, the same transfer ID completes on a direct session. The
fixture compares SHA-256 digests, both receipts and inbox multiplicity.
