# UDX interoperability

The [Blood port](../../deps/libudx) targets the UDX v1 wire protocol at [libudx 25b063b](https://github.com/holepunchto/libudx/tree/25b063b9f708e7990383446a65280b32c56325ae). The reference peer uses the npm lockfile's `udx-native` 1.19.2 addon. Its build manifest selects this libudx revision. The [C reference baseline](reference/README.md) explains how to build and test libudx independently and describes the limits of the prebuilt addon's provenance.

From a recursive checkout with local IPv4 loopback available, run the following commands at the root.

```sh
npm ci --ignore-scripts --no-audit --no-fund
blood test deps/libudx --engine vm
blood test deps/libudx --engine native
interop/udx/run.sh
```

The [packet driver](packets/verify.mjs) compares data, messages and selective acknowledgements across sequence wrap with a real JavaScript endpoint. The [stream driver](streams/verify.mjs) runs independent UDP endpoints on ephemeral loopback ports. A local relay drops one DATA packet in each direction, swaps two more and duplicates a packet. It checks recovery and transfers 393,247 bytes in each direction with JavaScript and Blood each acting as either endpoint. Successful tests require matching SHA-256 digests, write backpressure, retransmission by the native endpoints and graceful termination. Deadlines prevent a lost packet from hanging the suite.

The Blood VM tests cover protocol logic. The native binaries perform socket I/O. Each transport wrapper binds one UDP socket to one remote endpoint. The stream engine provides bounded queues, slow start, additive increase and multiplicative decrease, selective recovery and adaptive retransmission timers. It assumes a fixed 1,200-byte path MTU. Pacing, dynamic MTU discovery, multipath migration and the upstream BBR and RACK algorithms are not implemented. These loopback tests establish reliable exchange under the injected conditions. They do not measure throughput on a WAN or establish NAT traversal.
