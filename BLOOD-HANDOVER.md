# Quince Blood rewrite — implementation handover

**24 December 2026 · [lispmeister/quince](https://github.com/lispmeister/quince/tree/blood-rewrite) · branch `blood-rewrite`**

**Next in M1, implement the unsigned integer codec in Blood.** The [Compact Encoding fork](https://github.com/lispmeister/compact-encoding/tree/blood-port) is registered at `deps/compact-encoding`. The [JavaScript reference](interop/compact-encoding/reference/README.md) provides test vectors, a decoder and the upstream test inventory. The first Blood test should reproduce the 13-byte example below.

Read [Plan 001 in Markdown](QUINCE-BLOOD-PLAN-001.md) for the architecture, estimates, source repositories and acceptance criteria. The [HTML edition](QUINCE-BLOOD-PLAN-001.html) presents the same plan with navigation, diagrams and print styles. The two editions were committed in `df625b6` and `170f9ac` respectively.

### Suggested goal for the next agent

> Implement the native Blood rewrite in Plan 001, starting with Compact Encoding. Work through M1–M10 in dependency order, proving interoperability with the pinned reference implementations at each milestone. Preserve upstream tests and history, publish reproducible results, and leave each session with a pushed commit and a clear point to resume. The end-to-end demonstration is authenticated SMTP delivery between two Blood peers with whitelist enforcement, verified message signatures, durable local mail and retries, direct NAT traversal and encrypted relay fallback.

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

RocksDB entered through the [file transfer manager](src/transfer/manager.ts), which uses Hyperdrive and Corestore. Hypercore's default storage reaches `rocksdb-native` through `hypercore-storage`. The [inbox](src/inbox.ts) and [outbound queue](src/queue/queue.ts) already use files. Removing replicated file storage leaves SMTP, MIME attachments and the P2P transport as separate concerns.

## Where to resume

Follow [AGENTS.md](AGENTS.md). Use `tk` for task status and dependencies across sessions. Create tickets for work on `blood-rewrite` as it begins.

```sh
git status --short --branch
git submodule update --init --recursive
tk ready
tk show qui-5vi5
blood update
blood --version
gh auth status --hostname github.com
```

When beginning the codec, run `tk start qui-5vi5` and switch to `blood-port` inside the submodule. Check the branch against the revision recorded by Quince before editing. Keep the JavaScript reference checkout at the original tag as the fork advances.

### Linux verification on 24 December 2026

The [recursive clone check](.tickets/qui-vg31.md) verified the GitHub fork and the Quince pin. In that checkout, Quince built and passed 429 tests on Node v26.15.1. The [workspace experiment](.tickets/qui-yue4.md) passed standalone and consumer tests on Blood 0.0.22, including native tests and a consumer build. It used a disposable library to test the layout.

The [cryptography inventory](interop/crypto/README.md) maps the locked packages to Blood APIs and separates M2 primitive tests from M3 session tests. The [UDX baseline](interop/udx/reference/README.md) includes a repeatable Linux runner and explains which loss and reordering cases the upstream suites exercise. Both describe reference behavior. Blood interoperability still needs verification.

### Original baseline

| Check on 23 December 2026 | Result |
|---|---|
| Quince 0.1.2, Node.js 24.15.0 | All 429 reference tests passed with `npm test`. Some tests require loopback sockets. |
| Blood 0.0.19 on macOS ARM64 | A temporary package passed tests, native tests, checking, linting, compilation and execution. Clang, CMake and Ninja were available. |
| GitHub | `gh` authenticated as `lispmeister` with admin access to Quince. All ten upstream repositories in Plan 001 §7 were accessible. No matching forks were found under that account. Recheck before creating anything. |
| CI | [Quince CI](.github/workflows/ci.yml) runs Node.js jobs on the main branches. Blood and `blood-port` need their own coverage. Linux execution remains unverified. |

The user expects the implementation agent to use `gh` and Git to create forks, check out sources and maintain branches. Keep Quince on `blood-rewrite`. Use `blood-port` in each dependency fork. Preserve upstream history, license, notices, source and tests.

### M1 — Compact Encoding

| Item | Starting point |
|---|---|
| Upstream | [holepunchto/compact-encoding](https://github.com/holepunchto/compact-encoding/tree/3e126b262d07aee3c887668e175291d8ca1b50cb) |
| Pinned release | `v2.19.0` at commit `3e126b262d07aee3c887668e175291d8ca1b50cb` |
| Fork | `lispmeister/compact-encoding` on branch `blood-port` |
| Reference suite | [test.js](https://github.com/holepunchto/compact-encoding/blob/3e126b262d07aee3c887668e175291d8ca1b50cb/test.js) and `index.js` matched the locked npm package. All 48 groups and 250 assertions passed in the fork. |
| Plan 001 estimate | 12–20 person-days for M1 |

**First working example.** Create the library with its own `package.blood` inside the fork. Reproduce the first unsigned-integer test using the handover vector in [uint.json](interop/compact-encoding/reference/uint.json).

```text
Values in sequence    42, 4200, 9007199254740991
Encoded bytes (hex)   2a fd 68 10 ff ff ff ff ff ff ff 1f 00
Total length          13 bytes
```

Check size calculation, exact bytes, decoding, final cursor position and failure when reading past the end. Have JavaScript decode Blood output and Blood decode JavaScript output. Save reproducible fixtures with the reference commit and generation command.

**M1 is complete when** the native suite accounts for every upstream test group, covers boundary and malformed inputs, and verifies both directions across the supported encodings. Translate all applicable tests. Document any runtime-specific exclusions and their rationale. Record CI results and the tested revisions. A Blood-only round trip cannot establish interoperability.

## Working conventions for a long-running port

Add dependency forks as flat Git submodules under `deps/<repository>` as each milestone needs them. Keep shared interoperability tests and fixtures in Quince’s `interop/` directory. Switch to `blood-port` inside a submodule before editing. Push tested fork commits before recording their revisions in Quince. Verify the pins in a clean recursive checkout and in CI.

Follow the daily update policy in Plan 001 §3. Use the latest stable Blood release. Declare local packages as workspace members and resolve `.Path` relative to the consumer manifest. Blood 0.0.22 omits local workspace members from `package.lock`, so verify each submodule’s Git revision and clean working tree. Target macOS ARM64 and Linux x86-64 first.

Use the Blood skill and the installed `blood guide packages` and `blood guide testing` for the installed compiler. Run `blood test` during development. Finish each package with `blood check`, `blood lint` and, for binaries, `blood build`. Keep reference tests separate from the shipped runtime. A more detailed Plan 002 was proposed for engineering conventions and M1. It has not been written and is optional for starting the first test.

For each milestone, record the upstream and fork commits, test commands, results, unresolved compatibility questions and next reproducible step in the corresponding ticket. Follow the repository's closeout instructions, push work in each affected repository and verify the remote branches. Keep durable decisions and interoperability evidence in Git so a fresh clone can resume even without the local tracker.

## Later milestones and decisions

| Milestones | Evidence required by Plan 001 |
|---|---|
| M2–M3 | Compatible cryptographic vectors and encrypted Noise sessions with JavaScript peers in both directions. |
| M4 | Reliable streams against libudx under packet loss, reordering and congestion. |
| M5–M8 | Isolated HyperDHT participation, connection to an existing peer, separate NAT networks and encrypted relay fallback. |
| M9–M10 | Authenticated SMTP mail between two Blood instances, persistent queues, inboxes and agent integration. |

For networking, exercise JavaScript to JavaScript, Blood to JavaScript, JavaScript to Blood and Blood to Blood. Separate NAT environments and a reachable relay will be needed later. M1 can run locally.

**Mail wire protocol remains open.** Today [SMTP submission](src/smtp/session.ts) is local. The [peer transport](src/transport/transport.ts#L265) sends Base64-encoded MIME inside newline-delimited JSON `MESSAGE` packets and expects an `ACK`. The recommendation was to run SMTP directly over encrypted peer streams. That changes interoperability with existing Quince peers. Decide whether to support the legacy framing before M9. Holepunch transport compatibility alone does not resolve this choice.

**Identity, signatures and receipt semantics need explicit tests.** The existing [identity exchange](src/transport/transport.ts#L200) records a key from `IDENTIFY`. The Blood design should bind authorization to the authenticated peer. [Message signing](src/crypto.ts) covers the MIME body hash and puts the signature in `X-Quince-Signature`. The [receive path](src/index.ts#L594) logs failed verification and acknowledges receipt before durable delivery. Specify signed bytes, handling of invalid signatures and when to acknowledge a message before freezing the mail protocol.

**Production release requires separate security review.** Plan 001 records that Blood 0.0.19 cryptography is pre-alpha and unaudited. Treat interoperability results as evidence of compatible behavior. Independent validation and security review remain necessary before using real mail or production keys.
