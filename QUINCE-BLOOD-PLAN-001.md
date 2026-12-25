# Quince Blood Plan 001 — Native Holepunch networking and SMTP mail

**Status** — Architectural proposal, 23 December 2026

**Baseline** — Quince 0.1.2 and the latest stable Blood release

The central technical objective is **a native Blood implementation of the Holepunch networking protocols**. Quince will use that implementation to send SMTP mail over encrypted peer-to-peer connections, authorize peers by public key, sign message hashes and manage its own local storage.

The existing Holepunch repositories serve as reference implementations and interoperability test targets. The released application will run without a JavaScript runtime, Node.js dependencies, C library bindings for the protocols or distributed storage infrastructure.

## 1. Revised architecture

The project produces two independently useful components.

- **Quince** — A secure SMTP mail transfer agent written in Blood.
- **Blood P2P networking libraries** — A reusable, Holepunch-compatible networking stack written in Blood.

```text
┌──────────────────────────────────────────────────┐
│                  Quince                          │
│                                                  │
│   SMTP     POP3     HTTP     SSE     CLI          │
│                                                  │
│   Inbox    Outbox   Queue    Whitelist           │
│   MIME     Identity Message signatures           │
├──────────────────────────────────────────────────┤
│              Blood P2P libraries                 │
│                                                  │
│   HyperDHT          Peer discovery               │
│   DHT-RPC           Distributed routing          │
│   Hole punching     NAT traversal                │
│   Blind Relay       Relay fallback               │
│   SecretStream      Encrypted streams            │
│   Noise             Authenticated handshake      │
│   UDX               Reliable UDP transport       │
│   Compact Encoding  Wire serialization           │
├──────────────────────────────────────────────────┤
│             Blood standard library               │
│                                                  │
│   UDP · TCP · Poll · Crypto · Bytes · Files      │
├──────────────────────────────────────────────────┤
│                Operating system                  │
└──────────────────────────────────────────────────┘
```

Blood implements the application, networking protocols and cryptographic functionality. The standard library provides access to operating system services.

## 2. Revised component decisions

| Component | Decision |
|---|---|
| SMTP client and server | Rewrite in Blood |
| POP3 server | Rewrite in Blood |
| HTTP API | Rewrite in Blood |
| SSE notifications | Rewrite in Blood |
| Message queue | Rewrite in Blood |
| Inbox and outbox | Rewrite in Blood |
| Identity management | Rewrite in Blood |
| Signed message hashes | Rewrite in Blood |
| Whitelist | Rewrite in Blood |
| HyperDHT | Rewrite in Blood |
| DHT-RPC | Rewrite in Blood |
| NAT traversal | Rewrite in Blood |
| UDX | Rewrite in Blood |
| Noise handshake | Rewrite in Blood |
| SecretStream | Rewrite in Blood |
| Blind Relay | Rewrite in Blood |
| Compact Encoding | Rewrite in Blood |
| Hyperswarm | Omit initially |
| Hyperdrive | Remove |
| Hypercore | Remove |
| Hyperbee | Remove |
| Hyperblobs | Remove |
| Corestore | Remove |
| RocksDB | Remove |
| Node.js / Bare runtime | Remove |
| JavaScript compatibility packages | Remove |
| Native addon bindings | Remove |

The Blood release also eliminates the TypeScript development toolchain. The original implementations remain available for comparison during development.

## 3. Foundations already available in Blood

**Daily toolchain updates.** Use the latest stable Blood release for Quince and every dependency port. Run `blood update` daily and before building if the daily check was missed. CI should resolve the latest stable release on each run. Record `blood --version` with test results and use the matching standard library and Blood skill. After an upgrade, rerun package and interoperability tests, checking, linting and binary builds. Report regressions in `tk` and keep dependency revisions pinned until verified.

The original assessment used Blood 0.0.19 and the corresponding [standard library source](https://github.com/anomalyco/blood/tree/v0.0.19/std).

| Required capability | Existing Blood implementation | Assessment |
|---|---|---|
| UDP sockets | `std.sys.Net` | Available |
| TCP sockets | `std.sys.Net` | Available |
| Event polling | `std.sys.Poll` | Available |
| Binary buffers | `std.bytes.Bytes` | Available |
| Filesystem | `std.sys.Fs` | Available |
| Cryptographic randomness | `std.sys.Random` | Available |
| Ed25519 signatures | `std.crypto` | Available |
| X25519 | `std.crypto` | Available |
| BLAKE2b | `std.crypto` | Available |
| SHA-512 | `std.crypto` | Available |
| ChaCha20-Poly1305 | `std.crypto` | Available |
| Poly1305 | `std.crypto` | Available |
| HTTP and SSE | `pkg/http` | Available |
| Embedded key-value storage | `pkg/kv` | Available |
| Property testing and simulation | `pkg/verify` | Available |
| Holepunch-compatible Noise | — | Implement |
| Sodium-compatible SecretStream | — | Implement |
| UDX | — | Implement |
| HyperDHT | — | Implement |

Blood's `pkg/noise` generates procedural noise for graphics. It is unrelated to the Noise cryptographic protocol.

**Production security constraint.** [Blood's cryptographic standard library](https://github.com/anomalyco/blood/blob/v0.0.19/std/crypto/README.md) is explicitly pre-alpha and unaudited. It can serve as a development foundation. Independent security review and validation are essential before production deployment.

## 4. Protocol compatibility defines the porting scope

The existing JavaScript application reaches UDX through several runtime-specific layers.

```text
JavaScript application
    └── udx-native
         ├── require-addon
         ├── bare-addon-resolve
         ├── bare-module-resolve
         ├── streamx
         ├── b4a
         └── libudx
              └── libuv
```

A Blood implementation could use the following structure.

```text
Blood application
    └── udx
         ├── std.sys.Net
         ├── std.sys.Poll
         ├── std.bytes
         └── std.time
```

The port must reproduce UDX packet handling, stream behavior, congestion control and reliability guarantees. Blood's networking facilities provide the foundation previously supplied by libuv. JavaScript runtime adapters can be omitted.

The same principle applies to cryptography. Implement the operations and message formats used by Holepunch in Blood. Unrelated libsodium APIs fall outside this scope.

## 5. Prioritized Blood implementation plan

The estimates include implementation, translation of applicable upstream tests and interoperability testing. Each estimate assumes the prerequisite components are available.

### P0 — Binary encoding and cryptography

| Blood package | Reference source | Estimated person-days |
|---|---|---:|
| Compact encoding | [compact-encoding](https://github.com/holepunchto/compact-encoding) | 12–20 |
| Network encoding | [compact-encoding-net](https://github.com/holepunchto/compact-encoding-net) | 3–5 |
| Bitfield encoding | [compact-encoding-bitfield](https://github.com/holepunchto/compact-encoding-bitfield) | 2–4 |
| Binary utility functions | [b4a](https://github.com/holepunchto/b4a) | 3–5 |
| Key encoding | [z32](https://github.com/mafintosh/z32) | 2–4 |
| Holepunch cryptographic functions | [hypercore-crypto](https://github.com/holepunchto/hypercore-crypto) | 5–10 |
| Required sodium-compatible operations | [libsodium](https://github.com/jedisct1/libsodium) | 30–60 |
| Noise curve adapter | [noise-curve-ed](https://github.com/holepunchto/noise-curve-ed) | 5–10 |
| Noise handshake | [noise-handshake](https://github.com/holepunchto/noise-handshake) | 15–30 |
| SecretStream | [sodium-secretstream](https://github.com/mafintosh/sodium-secretstream) | 10–20 |
| Holepunch encrypted streams | [hyperswarm-secret-stream](https://github.com/holepunchto/hyperswarm-secret-stream) | 15–30 |
| | **Subtotal** | **102–198** |

HyperDHT uses a specific [Noise IK handshake configuration](https://github.com/holepunchto/hyperdht/blob/main/lib/noise-wrap.js) with its Ed25519 curve adapter. Generic Noise support alone would be insufficient.

### P1 — Reliable UDP transport

UDX is likely the largest individual networking engineering challenge.

| Blood package or component | Reference source | Estimated person-days |
|---|---|---:|
| UDX protocol implementation | [libudx](https://github.com/holepunchto/libudx) | 85–160 |
| Blood stream API and lifecycle | [udx-native](https://github.com/holepunchto/udx-native) | 15–30 |
| Stream buffering and backpressure | [streamx](https://github.com/mafintosh/streamx) | 8–15 |
| Adaptive timeouts | [adaptive-timeout](https://github.com/holepunchto/adaptive-timeout) | 2–4 |
| Loss, congestion and interoperability tests | [libudx tests](https://github.com/holepunchto/libudx) | 20–40 |
| | **Subtotal** | **130–249** |

[UDX](https://github.com/holepunchto/libudx) provides reliable, multiplexed and congestion-controlled streams over UDP. The Blood implementation must interoperate with existing Holepunch peers under packet loss, reordering, congestion and changing network conditions.

### P2 — Distributed networking and NAT traversal

| Blood package | Reference source | Estimated person-days |
|---|---|---:|
| Kademlia routing table | [kademlia-routing-table](https://github.com/holepunchto/kademlia-routing-table) | 5–10 |
| DHT-RPC | [dht-rpc](https://github.com/holepunchto/dht-rpc) | 30–55 |
| NAT sampling | [nat-sampler](https://github.com/mafintosh/nat-sampler) | 3–6 |
| Address classification | [bogon](https://github.com/mafintosh/bogon) | 2–4 |
| HyperDHT core | [hyperdht](https://github.com/holepunchto/hyperdht) | 40–75 |
| Hole punching and connection establishment | [hyperdht](https://github.com/holepunchto/hyperdht) | 25–50 |
| Protocol multiplexing | [protomux](https://github.com/holepunchto/protomux) | 10–20 |
| Blind relay | [blind-relay](https://github.com/holepunchto/blind-relay) | 12–25 |
| Routing caches, queues and scheduling | Various upstream utilities | 10–20 |
| Cross-network interoperability tests | Existing Holepunch implementations | 20–40 |
| | **Subtotal** | **157–305** |

Blood applications should be able to participate in the existing public Holepunch DHT. As the [official Pear documentation](https://docs.pears.com/p2p/how-to/connect-to-peers/connect-two-peers-by-key-with-hyperdht/) explains, some NAT combinations require a relay. Relay compatibility therefore remains in scope.

### P3 — Quince mail application

| Component | Reference source | Estimated person-days |
|---|---|---:|
| Configuration and CLI | [Quince](https://github.com/lispmeister/quince) | 5–8 |
| Identity management | [identity.ts](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/identity.ts) | 4–7 |
| Whitelist and authorization | [transport.ts](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/transport/transport.ts) | 3–6 |
| SMTP server | [src/smtp](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/smtp) | 7–12 |
| SMTP client | [RFC 5321](https://datatracker.ietf.org/doc/html/rfc5321) | 5–10 |
| MIME handling and attachments | Quince and MIME standards | 6–12 |
| Message signing and verification | [crypto.ts](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/crypto.ts) | 4–8 |
| Local message storage | [inbox.ts](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/inbox.ts) | 5–10 |
| Delivery queue and retries | [src/queue](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/queue) | 5–10 |
| POP3 server | [src/pop3](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/pop3) | 5–9 |
| HTTP API | [src/http](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/http) | 5–10 |
| SSE | [sse.ts](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/http/sse.ts) | 2–4 |
| End-to-end testing | [test](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/test) | 10–20 |
| | **Subtotal** | **66–126** |

## 6. Overall revised effort

| Phase | Minimum person-days | Maximum person-days |
|---|---:|---:|
| P0 — Encoding and cryptography | 102 | 198 |
| P1 — UDX transport | 130 | 249 |
| P2 — Distributed networking | 157 | 305 |
| P3 — Quince application | 66 | 126 |
| **Total** | **455** | **878** |

These are preliminary human engineering effort estimates. They assume reuse of existing Blood standard library implementations, initial Linux and macOS support, and functional compatibility with the selected upstream protocols.

Independent cryptographic audits, substantial Blood compiler improvements and production-scale performance optimization require additional work.

The [original dependency assessment](spec/BLOOD-DEPENDENCIES.md) estimated 11,063 person-days for full runtime project parity, including RocksDB, libuv and libsodium. This revised estimate covers the functionality required by Quince and the Holepunch networking protocols. Full upstream test parity for every excluded API would increase it.

## 7. Repository strategy

Quince maintains a flat set of Git submodules on `blood-rewrite`. Add each dependency fork under `deps/<repository>` when its milestone begins. Develop the port on `blood-port` in the fork. Quince pins the exact tested commit of each fork, so a new commit on a fork cannot change an existing Quince checkout.

| Upstream repository | Proposed fork | Branch |
|---|---|---|
| holepunchto/compact-encoding | lispmeister/compact-encoding | `blood-port` |
| holepunchto/hypercore-crypto | lispmeister/hypercore-crypto | `blood-port` |
| holepunchto/noise-curve-ed | lispmeister/noise-curve-ed | `blood-port` |
| holepunchto/noise-handshake | lispmeister/noise-handshake | `blood-port` |
| holepunchto/hyperswarm-secret-stream | lispmeister/hyperswarm-secret-stream | `blood-port` |
| holepunchto/libudx | lispmeister/libudx | `blood-port` |
| holepunchto/dht-rpc | lispmeister/dht-rpc | `blood-port` |
| holepunchto/hyperdht | lispmeister/hyperdht | `blood-port` |
| holepunchto/protomux | lispmeister/protomux | `blood-port` |
| holepunchto/blind-relay | lispmeister/blind-relay | `blood-port` |

Each fork retains its upstream history, license, reference implementation and original tests. Its Blood implementation has its own `package.blood` manifest and native test suite.

Smaller utility implementations could be consolidated into shared Blood packages while preserving their upstream provenance and applicable tests.

### Adding a port

Start with `deps/compact-encoding` in M1. Verify that upstream `v2.19.0` resolves to `3e126b262d07aee3c887668e175291d8ca1b50cb`. Create and push the fork’s `blood-port` branch from that commit if absent. Preserve existing work when resuming a port. For a new submodule, run these commands from the Quince root.

```sh
git submodule add -b blood-port https://github.com/lispmeister/compact-encoding.git deps/compact-encoding
git add .gitmodules deps/compact-encoding
```

Review and commit both changes together. The `.gitmodules` file records the path, URL and branch. The Quince commit records the dependency commit at that path. Follow the same convention for every fork in the table. Keep shared dependencies at the top level under `deps/` and avoid nested submodules.

### Reproducing and updating a checkout

After cloning or pulling Quince, run `git submodule update --init --recursive` locally and in CI. Leave out `--remote` so tests use the recorded revisions. A fresh clone can also use `git clone --recurse-submodules -b blood-rewrite https://github.com/lispmeister/quince.git`.

Submodule updates normally leave a detached HEAD. Before editing, switch to `blood-port` inside the fork and check its history against the pinned commit. Run the library tests, commit and push the fork first. Then stage the new dependency revision in Quince, run the interoperability tests and commit the tested revision. Verify that a clean recursive checkout reproduces the result.

Keep library tests in their forks and shared fixtures and cross-library tests in Quince’s `interop/` directory. During M1, verify how the current compiler resolves local packages from `deps/`. Check that any package lockfiles resolve to the same revisions as the submodules.

## 8. Interoperability as the acceptance criterion

Two implementations developed together can share the same misunderstanding of a protocol and still pass all their own tests. Every networking component should therefore be tested against the original implementation.

| Client | Server | Purpose |
|---|---|---|
| JavaScript | JavaScript | Reference behavior |
| Blood | JavaScript | Outbound compatibility |
| JavaScript | Blood | Inbound compatibility |
| Blood | Blood | Independent native operation |

JavaScript and C implementations remain available in the development and testing environment. The released Quince application runs entirely in Blood.

| Milestone | Acceptance criterion |
|---|---|
| M1 | Blood produces byte-identical compact encodings |
| M2 | Blood passes cryptographic compatibility vectors |
| M3 | Blood and JavaScript establish an encrypted Noise session |
| M4 | Blood exchanges reliable UDX streams with libudx |
| M5 | Blood participates in an isolated HyperDHT network |
| M6 | Blood discovers and connects to an existing HyperDHT peer |
| M7 | Blood establishes connections across separate NAT networks |
| M8 | Blood peers communicate through an encrypted blind relay |
| M9 | Two Blood instances exchange authenticated SMTP email |
| M10 | Quince provides persistent queues, inboxes and agent integration |

## 9. Recommendation

The native Blood implementation of the Holepunch networking stack could become a reusable foundation for decentralized messaging, encrypted remote procedure calls, peer-to-peer applications, distributed agent coordination, direct file transfers and services addressed by public keys.

Quince would be its first substantial application and integration test.

Start with **Compact Encoding, Noise and UDX**. They are foundational, independently testable and useful beyond Quince. Once those components interoperate with the original implementations, build HyperDHT on top of them.

The objective is **100% Blood application code, Holepunch wire compatibility, independent local storage and zero JavaScript runtime dependencies**.
