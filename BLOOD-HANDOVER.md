# Quince Blood rewrite — implementation handover

> **Historical baseline for Plan 001.** [Plan 002](QUINCE-BLOOD-PLAN-002.md) adds resumable attachments, typed mail, search, contact management and introductions. Use the [current guide](README.md) for the native application.

**24 December 2026 · [lispmeister/quince](https://github.com/lispmeister/quince/tree/blood-rewrite) · branch `blood-rewrite`**

Build the [native application](app/README.md), [run two accounts with a private bootstrap node](app/README.md#host-a-private-bootstrap-node) or [install a tested archive](release/README.md). The executable supplies the account service, private discovery node and relay. JavaScript and C peers are retained for development and interoperability checks.

### Plan 001 milestones

**M1 accepted.** The [Blood library](https://github.com/lispmeister/compact-encoding/blob/566882d158940ef498b8417708ca4b4250e9cefc/BLOOD.md) now covers all 48 upstream groups. The [interoperability runner](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/compact-encoding/runner/README.md) maps each group to its fixtures and documents limits. See [final M1 acceptance](.tickets/qui-8w1e.md) for clean checkout evidence.

**M2 accepted.** The [crypto runner](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/crypto/README.md) checks Ed25519 identities and DH, BLAKE2b, namespace derivation, HMAC, HKDF, ChaChaPoly, SecretBox and SecretStream. See [M2 acceptance](.tickets/qui-wqyj.md) for revisions and CI.

**M3 accepted.** The [Noise runner](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/noise/README.md) connects Blood to JavaScript in both roles, with native and JS peer pairs as controls. See [M3 acceptance](.tickets/qui-bnlv.md). The tests use disposable keys.

**M4 accepted.** The [UDX runner](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/udx/README.md) checks real UDP delivery with packet loss, reordering and duplication. See [M4 acceptance](.tickets/qui-884h.md) for revisions and CI.

**M5 accepted.** The [DHT runner](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/dht/README.md) exercises isolated bootstrap, routing and signed peer records bidirectionally with JavaScript. See [M5 acceptance](.tickets/qui-5pe9.md).

**M6 accepted.** The [direct connection driver](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/dht/README.md) tests connecting to a HyperDHT peer through one trusted seed. See [discovery evidence](.tickets/qui-ox0d.md).

**M7 accepted locally.** The [NAT lab](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/nat/README.md) checks two isolated Linux gateways, stable IPv4 mappings and direct encrypted streams. See [the experiment](.tickets/qui-dxcg.md).

**M8 accepted.** The [relay runner](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/relay/README.md) compares JS pairing and forwards encrypted UDX between two native peers through a third process. See [the data plane](.tickets/qui-tglw.md).

**M9 accepted.** The [native application](app/README.md) sends signed MIME over authenticated SMTP. The [delivery probe](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/delivery/README.md) covers storage acknowledgement, failures and duplicate handling. See [the CLI ticket](.tickets/qui-34sm.md).

**M10 accepted.** The [private store](storage/README.md) and [agent interface](agent/README.md) share a durable queue and inbox across processes. See [agent verification](.tickets/qui-jtgc.md) and [platform checks](.tickets/qui-0bm6.md).

Read [Plan 001 in Markdown](QUINCE-BLOOD-PLAN-001.md) for the architecture, estimates, source repositories and acceptance criteria. The [HTML edition](QUINCE-BLOOD-PLAN-001.html) presents the same plan with navigation, diagrams and print styles. The two editions were committed in `df625b6` and `170f9ac` respectively.

### Reproducing the milestone demonstrations

Use the [native quick start](app/README.md) and the [CI workflow](.github/workflows/blood.yml) for the supported commands. Record new findings in the [append-only porting log](BUGS-FOUND-DURING-PORTING.log).

## What the user wants

Build a native Blood mail application and reusable Blood networking libraries that interoperate with existing Pear/Holepunch peers. Two authorized peers should be able to exchange SMTP mail over an authenticated, encrypted connection, including across NATs where direct connections are possible. Support encrypted relay fallback when direct connections fail. Authorize peers by public key, sign message hashes, verify incoming signatures and manage mail locally.

**Every retained component is to be rewritten in Blood.** The user explicitly ruled out reimplementing RocksDB. The original JavaScript and C implementations remain valuable as independent test references. The released application should have no Node.js, Bare, JavaScript sidecar or native protocol bindings. Blood's standard library and operating system services are available.

| Area | Plan 001 scope |
|---|---|
| Networking | Compact Encoding, UDX, DHT-RPC, HyperDHT, NAT traversal, multiplexing and blind relay. Omit the higher-level Hyperswarm abstraction initially. |
| Security | Holepunch-compatible Noise IK with its Ed25519 adapter, encrypted streams, identity, whitelist and signed message hashes. Implement the required sodium-compatible operations in Blood. |
| Mail | SMTP client and server, MIME, queue and retries, inbox and outbox, POP3, HTTP, SSE and CLI. Use independent local storage abstractions. |
| Excluded | Hyperdrive, Corestore, Hypercore storage and replication, Hyperbee, Hyperblobs, RocksDB, libuv and runtime-specific compatibility layers. The required functions from `hypercore-crypto` remain in scope. |

The [original dependency assessment](spec/BLOOD-DEPENDENCIES.md) is useful for source revisions and test inventory. Its 11,063-person-day estimate assumed a full runtime port. **Plan 001 supersedes that scope** and estimates 455–878 person-days for the selected functionality. These are preliminary estimates of human effort. Independent audits, major compiler work and production optimization are additional.

RocksDB entered through the [file transfer manager](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/transfer/manager.ts), which uses Hyperdrive and Corestore. Hypercore's default storage reaches `rocksdb-native` through `hypercore-storage`. The [inbox](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/inbox.ts) and [outbound queue](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/queue/queue.ts) already use files. Removing replicated file storage leaves SMTP, MIME attachments and the P2P transport as separate concerns.

## Reproducing the checkout

Follow [AGENTS.md](AGENTS.md). Use `tk` for task status and dependencies across sessions. Create tickets for work on `blood-rewrite` as it begins.

```sh
git status --short --branch
git submodule update --init --recursive
tk ready
tk show qui-oiv8
blood update
blood --version
gh auth status --hostname github.com
```

Use disposable test keys and private data directories. All integration tests use local peers with explicit endpoints. The POP3 client test uses Python 3 and its standard library. The NAT lab needs a Linux kernel with unprivileged user and network namespaces and nftables.

Select an available ticket with `tk ready`, inspect it with `tk show <id>` and run `tk start <id>`. Use separate checkouts for parallel workers. Keep family changes in their assigned modules and tests. The integration owner merges the commits on `blood-port` and updates the Quince pin after testing.

Run the [Blood workflow](.github/workflows/blood.yml) checks from the workspace root with a full submodule history.

```sh
blood test --engine vm
blood test --engine native
blood check
blood lint
interop/compact-encoding/runner/run.sh
npm ci --ignore-scripts --no-audit --no-fund
interop/utilities/run.sh
interop/crypto/run.sh
interop/noise/run.sh
interop/udx/run.sh
interop/dht/run.sh
interop/relay/run.sh
interop/mail/run.sh
out=$(mktemp -d)
release/build.sh "$out/quince"
node interop/app/verify.mjs "$out/quince"
node interop/app/discover.mjs "$out/quince"
node interop/app/service.mjs "$out/quince"
node interop/delivery/peer.mjs "$out/quince"
node interop/agent/verify.mjs "$out/quince"
release/package.sh "$out/quince" "$out"
release/smoke.sh "$out"/quince-*.tar.gz
```

On a Linux host with the required namespace support, run the signed mail test across both gateways.

```sh
blood build nat_peer.main -o "$out/nat-peer"
interop/nat/run.sh "$out/nat-peer" "$out/quince"
```

### Integrated application and networking

The [Linux x86-64 and macOS ARM64 workflow](https://github.com/lispmeister/quince/actions/runs/51583337890) passed at `fc37c00` with Blood 0.0.22. A fresh recursive Linux checkout verified the ten pinned forks, passed 248 tests on each engine, returned clean check and lint results and passed all eight interoperability runners. The installed binary exchanged signed mail directly and by key with JavaScript absent from PATH. The hosted Linux runner skipped the namespace lab. All five scenarios passed locally in isolated namespaces. The original application passed 429 reference tests under Node 26.15.1.

| Area | How to verify it |
|---|---|
| Keys and encoding | [Utility checks](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/utilities/verify.mjs) exercise z-base-32, bitfields, network addresses and NAT sampling against the locked references. |
| UDX | [Shared socket tests](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/udx/README.md) transfer simultaneous streams under packet loss, delay changes, an MTU ceiling and address migration. |
| Peer discovery | [Maintained registrations](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/dht/README.md#maintained-registrations) cover renewal, withdrawal, stale routes and encrypted hole punching. Stock firewalled HyperDHT clients and servers run through both JS and Blood seed nodes. |
| Delivery by key | [Supervised accounts](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/app/service.mjs) check offline defaults, alias resolution, SMTP submission, signed attachments, retries, revocation and discovery without JavaScript infrastructure. |
| NAT and relay | [Five gateway scenarios](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/nat/README.md) check direct delivery, automatic fallback and successive messages in opposite directions through both native and JS blind relays. |
| Distribution | [Release checks](.tickets/qui-oiv8.md) record Linux x86-64 and macOS ARM64 builds. The [installer test](release/smoke.sh) checks archive integrity, a corrupt update, identity persistence and direct and key-based delivery without JavaScript in PATH. |

The network stack uses IPv4. The supervised receiver handles one incoming stream at a time. The native relay handles one pair at a time and resets its state between pairs. A private seed keeps signed registrations in memory and expires them after 20 minutes without refresh. Network delivery defaults to off. Public DHT participation requires explicit opt-in and has no live-network verification. Keep account data private and use disposable keys pending independent security review.

### Earlier milestone verification on 24 December 2026

[Linux x86-64 and macOS ARM64 CI](https://github.com/lispmeister/quince/actions/runs/51573582646) passed at `931dbb3` with the latest stable Blood 0.0.22. The hosted Linux runner lacked the capabilities for the optional namespace lab. The [local lab](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/nat/README.md) verified that path. The [porting log](BUGS-FOUND-DURING-PORTING.log) records the macOS UDP timing failure and its resolution.

The clean recursive checkout of `5d4db0c` built Quince in release mode with Blood 0.0.22, passed 209 tests on the VM and 209 on the native engine, and passed checking, linting and each interoperability runner. The Linux namespace lab delivered signed mail after both gateways blocked unsolicited traffic. The original JavaScript suite passed all 429 tests under Node 26.15.1 after building the reference app.

| Application check | Evidence |
|---|---|
| MIME and SMTP | Five [JavaScript comparisons](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/mail/codec/verify.mjs) and six [encrypted delivery cases](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/delivery/README.md) |
| Durability | 109 [filesystem and process checks](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/store/verify.mjs), including concurrent delivery, restart and retry |
| Native mail | Five [CLI cases](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/app/verify.mjs) and two [discovery cases](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/app/discover.mjs) with an isolated JS bootstrap node |
| Agent | [Authenticated loopback session](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/agent/verify.mjs) with HTTP, SSE, POP3 and mailbox changes from independent processes |

### Earlier Linux checkpoints

With the fork at `566882d` and Blood 0.0.22, each engine passed 92 workspace tests. All 48 original JavaScript groups, seven uint reference tests and 73 interoperability tests passed. The [lexint notes](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/compact-encoding/lexint/README.md) describe precision loss and a range of values that cannot be decoded in isolation. Blood rejects truncated array buffers where the JavaScript reference can silently zero-fill missing bytes.

The [cryptography inventory](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/crypto/README.md) maps the locked packages to Blood APIs and separates M2 primitive tests from M3 session tests. The [UDX baseline](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/udx/reference/README.md) includes a repeatable Linux runner and explains which loss and reordering cases the upstream suites exercise. M2 adds five native adapters. Both engines passed the expanded 116-test workspace. UDX has its own acceptance criteria.

### Original baseline

| Check on 23 December 2026 | Result |
|---|---|
| Quince 0.1.2, Node.js 24.15.0 | All 429 reference tests passed with `npm test`. Some tests require loopback sockets. |
| Blood 0.0.19 on macOS ARM64 | A temporary package passed tests, native tests, checking, linting, compilation and execution. Clang, CMake and Ninja were available. |
| GitHub | `gh` authenticated as `lispmeister` with admin access to Quince. All ten upstream repositories in Plan 001 §7 were accessible. No matching forks were found under that account. Recheck before creating anything. |
| CI | [Quince CI](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/.github/workflows/ci.yml) runs Node.js jobs on the main branches. Blood and `blood-port` need their own coverage. Linux execution remains unverified. |

The user expects the implementation agent to use `gh` and Git to create forks, check out sources and maintain branches. Keep Quince on `blood-rewrite`. Use `blood-port` in each dependency fork. Preserve upstream history, license, notices, source and tests.

### M1 — Compact Encoding

| Item | Starting point |
|---|---|
| Upstream | [holepunchto/compact-encoding](https://github.com/holepunchto/compact-encoding/tree/3e126b262d07aee3c887668e175291d8ca1b50cb) |
| Pinned release | `v2.19.0` at commit `3e126b262d07aee3c887668e175291d8ca1b50cb` |
| Fork | `lispmeister/compact-encoding` on branch `blood-port` |
| Reference suite | [test.js](https://github.com/holepunchto/compact-encoding/blob/3e126b262d07aee3c887668e175291d8ca1b50cb/test.js) and `index.js` matched the locked npm package. All 48 groups and 250 assertions passed in the fork. |
| Plan 001 estimate | 12–20 person-days for M1 |

**First verified example.** The [five uint vectors](interop/compact-encoding/reference/uint.json) include this sequence.

```text
Values in sequence    42, 4200, 9007199254740991
Encoded bytes (hex)   2a fd 68 10 ff ff ff ff ff ff ff 1f 00
Total length          13 bytes
```

Both decoders reported offsets 1, 4 and 13. Both rejected every truncated prefix of all five vectors. The uint sequence adapter limits cross-language comparisons to JavaScript safe integers. Native tests cover the full unsigned 64-bit range.

**M1 is complete when** the native suite accounts for every upstream test group, covers boundary and malformed inputs, and verifies both directions across the supported encodings. Translate all applicable tests. Document any runtime-specific exclusions and their rationale. Record CI results and the tested revisions. A Blood-only round trip cannot establish interoperability.

## Working conventions for a long-running port

Add dependency forks as flat Git submodules under `deps/<repository>` as each milestone needs them. Keep shared interoperability tests and fixtures in Quince’s `interop/` directory. Switch to `blood-port` inside a submodule before editing. Push tested fork commits before recording their revisions in Quince. Verify the pins in a clean recursive checkout and in CI.

Follow the daily update policy in Plan 001 §3. Use the latest stable Blood release. Declare local packages as workspace members and resolve `.Path` relative to the consumer manifest. Blood 0.0.22 omits local workspace members from `package.lock`, so verify each submodule’s Git revision and clean working tree. Target macOS ARM64 and Linux x86-64 first.

Use the Blood skill and the installed `blood guide packages` and `blood guide testing` for the installed compiler. Run `blood test` during development. Finish each package with `blood check`, `blood lint` and, for binaries, `blood build`. Keep reference tests separate from the shipped runtime.

For each milestone, record the upstream and fork commits, test commands, results, unresolved compatibility questions and next reproducible step in the corresponding ticket. Follow the repository's closeout instructions, push work in each affected repository and verify the remote branches. Keep durable decisions and interoperability evidence in Git so a fresh clone can resume even without the local tracker.

## Milestone criteria and decisions

| Milestones | Evidence required by Plan 001 |
|---|---|
| M2–M3 | Compatible cryptographic vectors and encrypted Noise sessions with JavaScript peers in both directions. |
| M4 | Reliable streams against libudx under packet loss, reordering and congestion. |
| M5–M8 | Isolated HyperDHT participation, connection to an existing peer, separate NAT networks and encrypted relay fallback. |
| M9–M10 | Authenticated SMTP mail between two Blood instances, persistent queues, inboxes and agent integration. |

**Mail wire protocol.** Native peers speak SMTP over the encrypted stream. The original [JSON transport](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/transport/transport.ts#L265) uses a different application protocol. The new implementation binds the SMTP envelope and MIME addresses to authenticated keys, checks the [original body signature](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/crypto.ts), and acknowledges only after durable storage. The [mail package](mail/README.md) documents signature scope and limits.

**Production release requires separate security review.** Plan 001 records that Blood 0.0.19 cryptography is pre-alpha and unaudited. Treat interoperability results as evidence of compatible behavior. Independent validation and security review remain necessary before using real mail or production keys.
