# HyperDHT interoperability

Run `npm ci --ignore-scripts --no-fund --no-audit` from the Quince root, then `interop/dht/run.sh`. The runner checks submodule ancestry and compares the reference JavaScript sources with the installed lockfile versions.

The socket probe binds three loopback endpoints. It simulates time to check source matching, cancellation, retries, expiry and late packets. The packet and record adapters compare DHT-RPC v3 and signed HyperDHT record bytes and failure behavior with the pinned JavaScript libraries.

The network test creates an isolated IPv4 network with two JavaScript bootstrap nodes. A native node learns contacts, queries and signs publications and withdrawals. JavaScript also queries and modifies records on the native node. The tests compare closest contacts and check invalid tokens and signatures. The bootstrap list and allowed referrals are restricted to loopback. No public nodes or long-lived identities are needed.

The current network test covers static addresses and a bounded routing table. The caller selects the seed and filters referrals. The test makes no claim about public reachability or long-running network churn.

## Encrypted connections

The direct adapter exercises both a pinned IPv4 endpoint and a server known only by its Ed25519 public key. The latter announces itself through an isolated JavaScript HyperDHT node. Blood resolves the record and routes the IK handshake through that node. It checks the authenticated server address before switching to direct encrypted UDX. See [the connection API](../../deps/hyperdht/DIRECT.md) for the address filter and absolute deadlines. Missing peers, refused identities and silent endpoints must fail. This test assumes reachable addresses. The [NAT lab](../nat/README.md) runs separately.

## SMTP by public key

Build `quince.main` and run `node interop/app/discover.mjs PATH_TO_QUINCE`. A native receiver signs a self announcement on one explicit JavaScript bootstrap node. The test verifies that the node learned the correct public key and UDP port. The sender receives only the seed address and expected key. The receiver checks the routed client address and identity before accepting the authenticated SMTP session. A second run denies an unknown sender and verifies the message remains queued.

## Maintained registrations

The [maintained driver](maintained/verify.mjs) verifies iterative lookups,
cycles and filtered referrals, silent seeds, lost packets, renewal, port
replacement and withdrawal. Both peers retain their UDP mapping while
negotiating the route. The driver repeats the authorization, encrypted
payload and stock peer tests through both JavaScript and Blood bootstrap
nodes. It also checks two native peers with a native bootstrap node.
Independent JS NoiseWrap and SecurePayload peers check encrypted
PEER_HOLEPUNCH payloads, token echo and rejection of changed sources.
The driver never bootstraps onto the public network.

Stock firewalled JavaScript clients and servers use dedicated UDP punch
sockets. The driver sets `quickFirewall: false` for these roles because
a quick loopback NAT ping during bootstrap can otherwise mark them reachable.
It checks the firewall state and connects using the upstream `dht.connect` and
`dht.createServer` APIs, checks confirmed port changes and exercises
failover when the first matching node has a stale registration.
