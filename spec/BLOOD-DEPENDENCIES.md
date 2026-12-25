# Quince dependency ports to Blood

**Estimate as of 23 December 2026** for Quince 0.1.2 and Blood 0.0.19. [Open the sortable workbook](../outputs/quince-blood-port-20261223/Quince-Blood.xlsx) to revise the estimates and inspect source and test sizes.

**Budget 11,063 person-days for the dependency stack** if the project requires new implementations of the runtime packages and their native libraries. The planning range is 5,869–22,025 days. Adding the TypeScript compiler and both declaration packages brings the estimate to **21,396 days**. These figures exclude the Quince application, new infrastructure, external audits and compiler development on Blood itself.

Start with **b4a**, **bare-events** and **compact-encoding**. Together they cost an estimated 39 days (23 for implementation and 16 for testing). They exercise byte ownership, event ordering and wire formats. Begin RocksDB, libuv and libsodium investigations in parallel. Compare actual pilot effort with the estimates before committing to the longer ports.

## Scope and effort

| Scope | Sources | Low days | Code days | Test days | Base days | High days |
|---|---:|---:|---:|---:|---:|---:|
| Runtime npm packages including two optional packages | 93 | 923 | 952 | 650 | 1,602 | 2,846 |
| Native engines, wrappers and compatibility code | 12 | 4,946 | 5,823 | 3,638 | 9,461 | 19,179 |
| **Runtime stack including native code** | 105 | 5,869 | 6,775 | 4,288 | 11,063 | 22,025 |
| Development packages | 3 | 5,194 | 5,304 | 5,029 | 10,333 | 22,652 |
| **All dependency ports** | 108 | 11,063 | 12,079 | 9,317 | 21,396 | 44,677 |

A day is one experienced engineer's eight-hour workday. Low and high are planning bounds, with the low end assuming straightforward translation and the high end allowing for redesign, compiler limitations, timing failures and interoperability rework. Totals add effort across independent projects. They do not predict elapsed time. Each row assumes its prerequisites have already been ported.

The scope covers new Blood implementations of the full package behavior and all upstream tests at the selected revisions, including fixtures, negative cases, generated cases, integration tests and cross-language comparisons. For type-only packages, translate the declarations and compile-pass and compile-fail cases. The native estimates assume no linking to the original engines. Blood's standard library and OS services are available. Reproduce language-specific semantics with equivalent Blood interfaces. Translate platform-specific cases and record any that cannot run on the initial macOS arm64 and Linux x86-64 targets. Full certification on additional platforms, performance tuning to match hand-written assembly and independent security review require separate budgets.

Estimates reflect implementation and test size, API complexity, concurrency, persistence, platform differences and protocol compatibility. Small packages have a minimum allowance for fork setup, package metadata and tests. The largest estimates have the greatest uncertainty. The [RocksDB adapter](https://github.com/holepunchto/librocksdb/blob/4e9393e22f959515162caed79ee3026fae172eda/CMakeLists.txt) selects the full [RocksDB 10.5.1 engine](https://github.com/meta/rocksdb/tree/v10.5.1). Its own build disables the engine tests. The estimate restores the entire upstream test scope.

## Why RocksDB appears in the estimate

Quince uses RocksDB for local Hyperdrive file replication. At startup, the [daemon](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/index.ts#L515) starts the [transfer manager](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/transfer/manager.ts#L41), which opens Corestore at `~/.quince/drives`. A failure there exits the current daemon. [Corestore](https://github.com/holepunchto/corestore/blob/7ffc3bae1c6a40faec4b6b5065285bfabf1603f2/index.js#L235) selects [Hypercore's default storage](https://github.com/holepunchto/hypercore/blob/c40679e8c19426c71025a831af353f4806a3a101/index.js#L176). [hypercore-storage](https://github.com/holepunchto/hypercore-storage/blob/03d385eb92ed90069983d95e9ea0312f82706f5b/index.js#L458) opens `rocksdb-native` at `~/.quince/drives/db` to persist [blocks, tree nodes, bitfields and metadata](https://github.com/holepunchto/hypercore-storage/blob/03d385eb92ed90069983d95e9ea0312f82706f5b/lib/tx.js#L50). The [inbox](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/inbox.ts#L62) uses individual mail files and a JSON index. The [outbound queue](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/queue/queue.ts#L34) stores one JSON file per message.

The full-port estimate includes the engine, librocksdb, rocksdb-native and libpath. Together those four projects account for 6,816 days. **A messaging-only milestone can defer this entire chain.** Make transfer initialization optional and handle file references explicitly in that mode.

For peer-compatible file transfer, a Blood implementation could provide the storage semantics behind Hypercore with a different local engine. Verify atomic batches, ordered scans, snapshots, locking, restart recovery and two-way replication with the existing Node peer. Existing drive directories would require migration or rehydration. This alternative needs its own estimate and would change the requirement to reproduce all four projects and their tests.

## Source and fork policy

The inventory uses the working copy of the [lockfile](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/package-lock.json) with SHA-256 `4a0a9c58f91ed4f6d864d907aaafe5f0feeeba5d9867f852371fe644418ef885` and the [manifest](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/package.json). The committed lockfile at `928495a` also contains obsolete Bun typings. This estimate follows the installed 96-package tree from the research request. All 96 registry integrity fields matched that working lockfile. The 12 other projects come from native build files. Build utilities used only by the upstream projects, uninstalled optional peers and dependencies of external test runners do not expand the port list.

Use one fork per repository. Keep the upstream remote and create `blood-port` from the linked base commit. Record the original commit, license and notices, original suite command and test inventory. Where two revisions share a fork, cover both suites. For Blood consumers, pin the accepted revision and record the lockfile. Preserve the JavaScript or native reference in Git history. Reimplement each test in Blood, map test names and fixtures to the original, explain skipped cases, compare outputs against the original and run the Blood test, check, lint and applicable build gates. Test peer interoperability in both directions. Independent review precedes production use of new cryptography. Forks and branches are proposed here.

**Sources requiring attention**

- `resource-on-exit@1.0.0` has a verified [npm release](https://registry.npmjs.org/resource-on-exit/-/resource-on-exit-1.0.0.tgz). Its declared GitHub repository returned 404. Recover history and tests before forking. The estimate is provisional.
- For is-property, the linked repository revision declares 1.0.1 but its entry file is byte-identical to 1.0.2. For noise-curve-ed, the v2.1.0 tag matches the installed entry file. Check both suites before selecting the final base. For @types/node, all 66 declarations matched the selected DefinitelyTyped revision.
- libsodium, libpath and bare-compat-napi have moving or range-based references. The links pin the snapshots measured here. Confirm them against the original release builds. Test [libuv 1.48.0](https://github.com/libuv/libuv/tree/v1.48.0) alongside 1.51.0 and [libjstl d08e05c](https://github.com/holepunchto/libjstl/tree/d08e05c5bfb8d913e559da917faa7025ffd6d4ad) alongside 098664c.

## Implementation order

Ranks put prerequisites before consumers. Lower priority numbers go first. Independent work can overlap across priority groups. Each source link opens the proposed base. The workbook lists direct prerequisite ranks, fork destinations, repository measurements and package archives.

### P0. Native engines and buffers

Start the largest independent ports early. Compare buffer behavior first.

| Rank | Dependency | Version or pin | Code days | Test days | Base days | Range | Focus |
|---:|---|---:|---:|---:|---:|---:|---|
| 1 | [b4a](https://github.com/holepunchto/b4a/tree/9733de474486ce615de7963d4fe736d75547df9c) | 1.7.5 | 6 | 4 | **10** | 6–16 | Buffer views, binary comparisons and text round trips |
| 2 | [libuv](https://github.com/libuv/libuv/tree/5152db2cbfeb5582e9c27c5ea1dba2cd9e10759b) | 1.51.0 + 1.48.0 | 680 | 400 | **1,080** | 620–2,000 | Event loop, platform I/O, timers and both release suites |
| 3 | [libsodium](https://github.com/jedisct1/libsodium/tree/35770039a37d1d96b03e3afe05c757973eb12063) | stable | 850 | 450 | **1,300** | 700–2,500 | Portable primitives, public API and known-answer vectors |
| 4 | [RocksDB](https://github.com/meta/rocksdb/tree/c007dd1da63fadc6bd0f34c7b8314cc29e7a42bd) | 10.5.1 | 4,050 | 2,650 | **6,700** | 3,400–14,000 | Storage engine, file formats, compaction and crash tests |
| 5 | [libudx](https://github.com/holepunchto/libudx/tree/25b063b9f708e7990383446a65280b32c56325ae) | 25b063b | 95 | 50 | **145** | 85–260 | Reliable UDP, packet ordering, loss, migration and timing |
| 6 | [libutf](https://github.com/holepunchto/libutf/tree/6b1a36f32697756e36d7acca82c2cb3bf8713168) | 6b1a36f | 12 | 6 | **18** | 11–32 | Unicode conversion and malformed sequences |
| 7 | [liburl](https://github.com/holepunchto/liburl/tree/03f148832a957e7ac3a5a3520ccb6cd88e86eee3) | 03f1488 | 22 | 14 | **36** | 22–64 | URL parsing, normalization and conformance cases |
| 8 | [libpath](https://github.com/holepunchto/libpath/tree/a68d0990dc70d91196cec5fc32d0138df01295e9) | Unpinned | 5 | 3 | **8** | 5–14 | Cross-platform path parsing and normalization |
| 9 | [librocksdb](https://github.com/holepunchto/librocksdb/tree/4e9393e22f959515162caed79ee3026fae172eda) | 4e9393e | 30 | 18 | **48** | 30–85 | Async operations, batches and snapshot lifetimes |
| 10 | [libjstl](https://github.com/holepunchto/libjstl/tree/098664c1b158e2cafd4c3fbab55709c7f56306db) | 098664c + d08e05c | 46 | 28 | **74** | 42–130 | Native value lifetimes and both binding revisions |
| 11 | [bare-compat-napi](https://github.com/holepunchto/bare-compat-napi/tree/17b70dc5c43b2b24a35093cfc2981bf27827f812) | Range ^1.3.x | 16 | 8 | **24** | 14–45 | API compatibility and exception propagation |
| 12 | [libsimdle](https://github.com/holepunchto/libsimdle/tree/014ad4ec6e81063632b57178f15afa8b6f5f0ebc) | 014ad4e | 9 | 6 | **15** | 9–28 | Vector scans and scalar equivalence |
| 13 | [libquickbit](https://github.com/holepunchto/libquickbit/tree/5ecf90893fab9ad0a35b3bb96eeaf811a6ed1ee5) | 5ecf908 | 8 | 5 | **13** | 8–21 | Indexed bit scans and updates |

### P1. Shared utilities and codecs

Match byte encodings, event order and backpressure.

| Rank | Dependency | Version or pin | Code days | Test days | Base days | Range | Focus |
|---:|---|---:|---:|---:|---:|---:|---|
| 14 | [bare-events](https://github.com/holepunchto/bare-events/tree/0f9e0e8dcc52b3970a9e72ab54032cb559927e51) | 2.8.2 | 5 | 3 | **8** | 5–13 | Listener order, cancellation and nested dispatch |
| 15 | [events-universal](https://github.com/holepunchto/events-universal/tree/a1ce7fedaa117d7a91934ce06ecc0e83f0a9fd3b) | 1.0.1 | 1 | 1 | **2** | 1–3 | Common event interface and delegation |
| 16 | [fast-fifo](https://github.com/mafintosh/fast-fifo/tree/16f48e2a25e74d95d50c0922a16922c9016e8a02) | 1.3.2 | 2 | 1 | **3** | 2–5 | Queue growth, wraparound and empty reads |
| 17 | [text-decoder](https://github.com/holepunchto/text-decoder/tree/7d61ece8d9f89788b7a209125ada4b0209038a9f) | 1.2.7 | 4 | 3 | **7** | 4–11 | Chunk boundaries and partial multibyte sequences |
| 18 | [streamx](https://github.com/mafintosh/streamx/tree/b93195ced019060bc654340af69d4fbd8cc5d470) | 2.23.0 | 18 | 14 | **32** | 18–56 | Backpressure, teardown, pipes and async iteration |
| 19 | [queue-tick](https://github.com/mafintosh/queue-tick/tree/059097e0f011cef814c9da331adb382906dd0cde) | 1.0.1 | 1 | 1 | **2** | 1–4 | Deferred callbacks and ordering |
| 20 | [ready-resource](https://github.com/holepunchto/ready-resource/tree/4136c76bfcac1b1cadcbfa47b22be08a200c20fd) | 1.2.0 | 2 | 2 | **4** | 2–7 | Open and close races and repeated calls |
| 21 | [which-runtime](https://github.com/holepunchto/which-runtime/tree/81c25b2c92fd9031bf7dc168c602f24c6973fb1b) | 1.3.2 | 1 | 1 | **2** | 1–4 | Platform and runtime identification |
| 22 | [bare-os](https://github.com/holepunchto/bare-os/tree/ef2bdabf4e69cacef589bcc6650a2015e499bdb1) | 3.6.2 | 11 | 5 | **16** | 10–30 | Environment, process and platform queries |
| 23 | [bare-path](https://github.com/holepunchto/bare-path/tree/d0085ec04eaba5357c32c5cfa8c5f7e78c1ed3be) | 3.0.0 | 6 | 3 | **9** | 5–16 | POSIX and Windows path semantics |
| 24 | [bare-url](https://github.com/holepunchto/bare-url/tree/6270387132af16d098d7e854d1fac9a0f65577b1) | 2.3.2 | 8 | 5 | **13** | 8–22 | URL objects, mutation and resolution |
| 25 | [bare-semver](https://github.com/holepunchto/bare-semver/tree/50783c46b75482288b17a96b75306f935dc8aa4e) | 1.0.2 | 4 | 2 | **6** | 4–10 | Version comparison and range matching |
| 26 | [bare-module-resolve](https://github.com/holepunchto/bare-module-resolve/tree/77940d3ec32695d309959225b6fc240ee03f5c34) | 1.12.1 | 10 | 8 | **18** | 10–32 | Imports, exports, conditions and error cases |
| 27 | [bare-addon-resolve](https://github.com/holepunchto/bare-addon-resolve/tree/9d762fc8edd038415ccea3b59ef6c5dd5831636c) | 1.10.0 | 8 | 7 | **15** | 8–26 | Native module search order and platform variants |
| 28 | [require-addon](https://github.com/holepunchto/require-addon/tree/902160030a740dd9bd026cc28de872982d00ebec) | 1.2.0 | 4 | 2 | **6** | 3–11 | Addon loading interface and failures |
| 29 | [safety-catch](https://github.com/mafintosh/safety-catch/tree/e51052c69391cb964a8a0138c64a8854595b5a4b) | 1.0.2 | 1 | 1 | **2** | 1–3 | Error classification and propagation |
| 30 | [nanoassert](https://github.com/emilbayes/nanoassert/tree/237fd5f382f077f0be45954741a935f2c6070660) | 2.0.0 | 1 | 1 | **2** | 1–2 | Assertion failure behavior |
| 31 | [unslab](https://github.com/holepunchto/unslab/tree/56642ff4ae5ab6949d1b52f3986cd594d96def9b) | 1.3.0 | 1 | 1 | **2** | 1–3 | Buffer ownership and slice isolation |
| 32 | [compact-encoding](https://github.com/holepunchto/compact-encoding/tree/3e126b262d07aee3c887668e175291d8ca1b50cb) | 2.19.0 | 12 | 9 | **21** | 12–35 | Binary layouts, boundaries and reference bytes |
| 33 | [compact-encoding-net](https://github.com/holepunchto/compact-encoding-net/tree/1003fee2c5ac3f872101e8d8035d54ec68fc30ac) | 1.2.0 | 3 | 2 | **5** | 3–8 | IPv4, IPv6 and endpoint serialization |
| 34 | [compact-encoding-bitfield](https://github.com/holepunchto/compact-encoding-bitfield/tree/7913e76973c5e6ca0fa59ce75c4db37a441e30bc) | 1.0.0 | 2 | 1 | **3** | 2–5 | Width prefixes and integer or byte inputs |
| 35 | [bits-to-bytes](https://github.com/holepunchto/bits-to-bytes/tree/be16066c605a370ce4fe3be5ee0d6c97260aa885) | 1.3.0 | 2 | 1 | **3** | 2–5 | Bit offsets and byte packing |
| 36 | [z32](https://github.com/mafintosh/z32/tree/63bb80e556435419eed53853045eaade1e418121) | 1.1.0 | 2 | 2 | **4** | 2–7 | Base32 vectors, invalid inputs and padding |
| 37 | [hypercore-id-encoding](https://github.com/holepunchto/hypercore-id-encoding/tree/5607a0e308d0badebf25f32e94d3615a4c9f22ed) | 1.3.0 | 2 | 1 | **3** | 2–5 | Key and identifier conversions |
| 38 | [hypercore-errors](https://github.com/holepunchto/hypercore-errors/tree/bb6c9c9b626264c8e3bf57e19f59c186c5e14111) | 1.5.0 | 2 | 1 | **3** | 2–5 | Stable error types, codes and messages |
| 39 | [timeout-refresh](https://github.com/mafintosh/timeout-refresh/tree/4db2530d8d80f094df20dc7fc4ff3ec7ddb6a8f1) | 2.0.1 | 2 | 2 | **4** | 2–7 | Timer refresh and cancellation |
| 40 | [signal-promise](https://github.com/mafintosh/signal-promise/tree/ad79374ce962fa0ec23f53c9d6df7372babefaef) | 1.0.3 | 2 | 2 | **4** | 2–7 | Wakeups, timeouts and missed notifications |
| 41 | [resolve-reject-promise](https://github.com/mafintosh/resolve-reject-promise/tree/30104118adf0358f54f183a801ecda1da4453bde) | 1.1.0 | 1 | 1 | **2** | 1–4 | Completion and error ordering |

### P2. Identity and P2P messaging

Exchange authenticated messages with a Node peer in both directions.

| Rank | Dependency | Version or pin | Code days | Test days | Base days | Range | Focus |
|---:|---|---:|---:|---:|---:|---:|---|
| 42 | [sodium-native](https://github.com/holepunchto/sodium-native/tree/1acca489656a248ab91cb8d8767ca2052fc862a1) | 5.0.10 | 65 | 55 | **120** | 65–215 | Binding semantics, buffer checks and native test parity |
| 43 | [sodium-universal](https://github.com/holepunchto/sodium-universal/tree/a8aa011f2de3555f46af26253ecff3fe3f9513bc) | 5.0.1 | 3 | 2 | **5** | 3–10 | Public symbol mapping and backend parity |
| 44 | [hypercore-crypto](https://github.com/holepunchto/hypercore-crypto/tree/fb5ce6da30660db7489940b13940757a6e7f7fee) | 3.6.1 | 5 | 4 | **9** | 5–16 | Key and tree operations against upstream vectors |
| 45 | [noise-curve-ed](https://github.com/holepunchto/noise-curve-ed/tree/c58b822af403fd1966d46c6f5e116932cba3c1eb) | 2.1.0 | 3 | 3 | **6** | 3–12 | Curve adapter and interoperability vectors |
| 46 | [noise-handshake](https://github.com/holepunchto/noise-handshake/tree/dc1f9c4398fa4335bbfdca5c4af25fdfdba86057) | 4.2.0 | 13 | 10 | **23** | 13–42 | Handshake state, transcripts and failure cases |
| 47 | [sodium-secretstream](https://github.com/mafintosh/sodium-secretstream/tree/ca011b60dc77188c8003dd06900d763e8682c876) | 1.2.0 | 3 | 3 | **6** | 3–11 | Message tags, stream state and close behavior |
| 48 | [@hyperswarm/secret-stream](https://github.com/holepunchto/hyperswarm-secret-stream/tree/3df4ba9571a8122227f66ae62aa6c2488547246b) | 6.9.1 | 13 | 10 | **23** | 13–40 | Encrypted stream setup, framing and shutdown |
| 49 | [protomux](https://github.com/holepunchto/protomux/tree/821a22a9f648c89717980add795af7cf01e9da34) | 3.10.1 | 9 | 7 | **16** | 9–27 | Channel scheduling, multiplexing and backpressure |
| 50 | [udx-native](https://github.com/holepunchto/udx-native/tree/636d838d1ae8061d7eee635d0406c62b1276a2df) | 1.19.2 | 35 | 24 | **59** | 35–105 | Socket and stream API, migration and resource lifetime |
| 51 | [xache](https://github.com/mafintosh/xache/tree/5d68fea5677ce06b537b1bd72dd832af8b457163) | 1.2.1 | 2 | 1 | **3** | 2–5 | Expiry, eviction and maximum size |
| 52 | [adaptive-timeout](https://github.com/holepunchto/adaptive-timeout/tree/8457541bb0f70adb31b46847a901ae2af78e7a18) | 1.0.1 | 2 | 2 | **4** | 2–7 | Latency sampling and timeout changes |
| 53 | [kademlia-routing-table](https://github.com/holepunchto/kademlia-routing-table/tree/dedc0ee4e0d3cf54e1aabaffae17a8501848811f) | 1.0.6 | 5 | 3 | **8** | 5–14 | Bucket splits, distance order and eviction |
| 54 | [nat-sampler](https://github.com/mafintosh/nat-sampler/tree/6ad6c9abdc07a8cb5dfde581df126f869e470560) | 1.0.1 | 2 | 2 | **4** | 2–7 | Address sampling and consistency checks |
| 55 | [time-ordered-set](https://github.com/mafintosh/time-ordered-set/tree/b518c52066b1a7b8ba5ddf1711f90fd1c87a823e) | 2.0.1 | 2 | 2 | **4** | 2–6 | Insertion order, expiry and removal |
| 56 | [dht-rpc](https://github.com/holepunchto/dht-rpc/tree/3e6aa62669d41eed40a0eaeda0b56a44360d4930) | 6.26.2 | 30 | 20 | **50** | 30–85 | Queries, routing, retries and multi-node tests |
| 57 | [blind-relay](https://github.com/holepunchto/blind-relay/tree/14f3673be76469e69908f1517aa6648a1dcccb79) | 1.4.0 | 9 | 6 | **15** | 9–26 | Channel pairing and relay teardown |
| 58 | [bogon](https://github.com/mafintosh/bogon/tree/43d66bc669e06301c0930c16edf6638a34d1d2e9) | 1.2.0 | 2 | 2 | **4** | 2–7 | Address range classification and edge cases |
| 59 | [record-cache](https://github.com/mafintosh/record-cache/tree/cbe0e52665b5286c6c37f1eb5c597cf7539cde45) | 1.2.0 | 3 | 2 | **5** | 3–8 | Expiration, deduplication and lookup |
| 60 | [hyperdht](https://github.com/holepunchto/hyperdht/tree/4b0f9092c44eb40e9cf9799d76d3fe8da107b329) | 6.29.0 | 70 | 45 | **115** | 65–210 | Discovery, hole punching and relay interoperability |
| 61 | [unordered-set](https://github.com/mafintosh/unordered-set/tree/aacee8d298750a52e928d8477a43a97d0fd6d97f) | 2.0.1 | 1 | 1 | **2** | 1–4 | Removal and index maintenance |
| 62 | [shuffled-priority-queue](https://github.com/mafintosh/shuffled-priority-queue/tree/549955b992ff563972c3865b72ac7449bd071095) | 2.1.0 | 2 | 2 | **4** | 2–6 | Priority ordering and randomized ties |
| 63 | [hyperswarm](https://github.com/holepunchto/hyperswarm/tree/ea38752dbb9eccdae69412c343855f3d112c5f19) | 4.16.0 | 23 | 17 | **40** | 23–70 | Topic discovery, connection limits and reconnection |

### P3. Storage and replication

Reopen existing data and resume replication after interruption.

| Rank | Dependency | Version or pin | Code days | Test days | Base days | Range | Focus |
|---:|---|---:|---:|---:|---:|---:|---|
| 64 | [teex](https://github.com/mafintosh/teex/tree/6fd5bfc74d259e9974db6b811f7fb7e5218be293) | 1.0.1 | 2 | 2 | **4** | 2–7 | Multi-reader fanout and cancellation |
| 65 | [bare-stream](https://github.com/holepunchto/bare-stream/tree/e1f1123ecea1657febd8d957c2ff9c58f93f1e2b) | 2.8.0 | 10 | 7 | **17** | 10–29 | Stream adapters, promises and web stream behavior |
| 66 | [bare-fs](https://github.com/holepunchto/bare-fs/tree/86fee5f4b19db9afad717987432521afc35d18d2) | 4.5.4 | 43 | 23 | **66** | 38–115 | File API, descriptors, watching and async failures |
| 67 | [fs-native-extensions](https://github.com/holepunchto/fs-native-extensions/tree/f2092aef6a5703934c7f7ba5bf57cd4b4537b6da) | 1.4.5 | 34 | 16 | **50** | 30–95 | Platform locks, sparse files and filesystem flags |
| 68 | [resource-on-exit](https://registry.npmjs.org/resource-on-exit/-/resource-on-exit-1.0.0.tgz) | 1.0.0 | 1 | 1 | **2** | 1–5 | Registration, deregistration and exit ordering |
| 69 | [fd-lock](https://github.com/holepunchto/fd-lock/tree/bca0ef8ac23268e93a3645c00cd53f89787f01e5) | 2.1.1 | 3 | 2 | **5** | 3–9 | Descriptor locks, contention and exit cleanup |
| 70 | [device-file](https://github.com/holepunchto/device-file/tree/45af763788b133922d70c8010a6aa1f98a3c8b1c) | 2.3.1 | 4 | 3 | **7** | 4–12 | Device-file lifetime, identity and lock handling |
| 71 | [refcounter](https://github.com/holepunchto/refcounter/tree/4047f858dd64a0df654222daa2aedd0f138dee1b) | 1.0.0 | 1 | 1 | **2** | 1–3 | Reference lifetime and final release |
| 72 | [rocksdb-native](https://github.com/holepunchto/rocksdb-native/tree/6d3ba099605710895079b3ee90603398ff2a9e3a) | 3.13.0 | 38 | 22 | **60** | 36–105 | Iterators, transactions, column families and cleanup |
| 73 | [index-encoder](https://github.com/holepunchto/index-encoder/tree/af50f7c1920fdef58493b12e0c07b8044c675fd1) | 3.4.0 | 4 | 3 | **7** | 4–12 | Ordered key encoding and sorting equivalence |
| 74 | [flat-tree](https://github.com/mafintosh/flat-tree/tree/b480dc7768c2b35d2b983439ec314d585dd10098) | 1.13.0 | 4 | 3 | **7** | 4–12 | Tree offsets, ranges and traversal |
| 75 | [is-property](https://github.com/mikolalysenko/is-property/tree/186608bb4904de827ac78f7a12eab67b35187561) | 1.0.2 | 2 | 1 | **3** | 2–5 | Property names and Unicode edge cases |
| 76 | [generate-object-property](https://github.com/mafintosh/generate-object-property/tree/2a24b6baec56fd4f00f12ad123d549beda64e8a0) | 2.0.0 | 1 | 1 | **2** | 1–3 | Property escaping and access syntax |
| 77 | [generate-string](https://github.com/mafintosh/generate-string/tree/2c4df1c0875702cbbac27421dfcbb3c5ab60712c) | 1.0.1 | 1 | 1 | **2** | 1–3 | Escaping, quoting and control characters |
| 78 | [hyperschema](https://github.com/holepunchto/hyperschema/tree/23da0b9bc906f68a58d54516603e724ac6944fe3) | 1.20.1 | 17 | 10 | **27** | 16–48 | Schema evolution, generated codecs and fixtures |
| 79 | [scope-lock](https://github.com/holepunchto/scope-lock/tree/4864a69efdc4443eed19680b19b5c7d6441bf442) | 1.2.4 | 2 | 2 | **4** | 2–7 | Contention, scope exit and cancellation |
| 80 | [hypercore-storage](https://github.com/holepunchto/hypercore-storage/tree/03d385eb92ed90069983d95e9ea0312f82706f5b) | 2.4.1 | 54 | 32 | **86** | 52–155 | Storage batches, migrations and snapshots |
| 81 | [big-sparse-array](https://github.com/mafintosh/big-sparse-array/tree/36e2a7a6e60e1bfe778ba5be03712f6ba4fb86d4) | 1.0.3 | 2 | 1 | **3** | 2–5 | Sparse offsets and allocation boundaries |
| 82 | [is-options](https://github.com/mafintosh/is-options/tree/beefd931e69cb899f9a0281d493ed11af4ccc401) | 1.0.2 | 1 | 1 | **2** | 1–3 | Value shapes and option discrimination |
| 83 | [random-array-iterator](https://github.com/mafintosh/random-array-iterator/tree/072f6d23b791975ad9dad34b0c29b87eb231c6e5) | 1.0.0 | 2 | 1 | **3** | 2–5 | Sampling, removal and iteration invariants |
| 84 | [simdle-native](https://github.com/holepunchto/simdle-native/tree/e03e0260a2abdc391fc0bcfe3f7e3cb8bddfc770) | 1.3.9 | 4 | 2 | **6** | 4–10 | Vector operation bindings and bounds |
| 85 | [simdle-universal](https://github.com/holepunchto/simdle-universal/tree/a78ac1302007c44fe70000c537e3be7885697278) | 1.1.2 | 3 | 2 | **5** | 3–9 | Portable backend and fallback equivalence |
| 86 | [quickbit-native](https://github.com/holepunchto/quickbit-native/tree/5325cdea0b61a40023ea13deaf766046e7b60a56) | 2.4.8 | 4 | 3 | **7** | 4–12 | Native bit access and boundary cases |
| 87 | [quickbit-universal](https://github.com/holepunchto/quickbit-universal/tree/8e73fd300eb3244fc3cecc2a16970187ebce8548) | 2.2.0 | 4 | 3 | **7** | 4–12 | Indexed bit operations and fallback parity |
| 88 | [hypercore](https://github.com/holepunchto/hypercore/tree/c40679e8c19426c71025a831af353f4806a3a101) | 11.26.0 | 160 | 110 | **270** | 155–490 | Log replication, forks, proofs and recovery suites |
| 89 | [corestore](https://github.com/holepunchto/corestore/tree/7ffc3bae1c6a40faec4b6b5065285bfabf1603f2) | 7.8.0 | 13 | 9 | **22** | 13–40 | Namespaces, concurrent opens and replication |

### P4. File transfer

Mirror files and resume interrupted transfers between Blood and Node.

| Rank | Dependency | Version or pin | Code days | Test days | Base days | Range | Focus |
|---:|---|---:|---:|---:|---:|---:|---|
| 90 | [codecs](https://github.com/mafintosh/codecs/tree/9ee152e3125b1c65f72c0027641f2e5f14bd2e28) | 3.1.0 | 2 | 1 | **3** | 2–5 | Text, JSON and custom codec dispatch |
| 91 | [debounceify](https://github.com/mafintosh/debounceify/tree/97ba02c8ef8e89176495dd99b1cb952ab100c761) | 1.1.0 | 1 | 1 | **2** | 1–4 | Coalescing work and propagating errors |
| 92 | [mutexify](https://github.com/mafintosh/mutexify/tree/2d3dff5380ac9fa2efd6e61767ba3e228586a23c) | 1.4.0 | 2 | 1 | **3** | 2–5 | Lock fairness, release and waiters |
| 93 | [varint](https://github.com/chrisdickinson/varint/tree/30e24d424c278a4d4ee33d4a00910fc12af95e2b) | 5.0.0 | 2 | 1 | **3** | 2–5 | Variable-width integer boundaries |
| 94 | [signed-varint](https://github.com/dominictarr/signed-varint/tree/4f572951f727ed2d7409873715bae2127d53ed4b) | 2.0.1 | 1 | 1 | **2** | 1–4 | Signed integer conversion and round trips |
| 95 | [protocol-buffers-encodings](https://github.com/mafintosh/protocol-buffers-encodings/tree/59bc47d9c5cae4bda1dcb5db92c30f56bbe65d70) | 1.2.0 | 4 | 3 | **7** | 4–12 | Primitive wire encodings and length prefixes |
| 96 | [rache](https://github.com/holepunchto/rache/tree/f657cbeb55599f3f197ec2441874e67bed94b2b6) | 1.0.0 | 2 | 2 | **4** | 2–7 | Random cache eviction and replacement |
| 97 | [hyperbee](https://github.com/holepunchto/hyperbee/tree/012caaf19bbae644f43eb8cabea87c03fc6101a5) | 2.27.3 | 45 | 29 | **74** | 44–135 | B-tree updates, range scans, diffs and history |
| 98 | [speedometer](https://github.com/mafintosh/speedometer/tree/a7b53aca2cf17c1bfd4daeadcba99881fb5dc09e) | 1.1.0 | 1 | 1 | **2** | 1–4 | Rate windows, clock changes and idle periods |
| 99 | [hyperblobs](https://github.com/holepunchto/hyperblobs/tree/57e84e3eddcf2152a05be8da4efaad17e7fdb919) | 2.9.0 | 13 | 7 | **20** | 12–35 | Blob ranges, chunk persistence and streaming |
| 100 | [unix-path-resolve](https://github.com/mafintosh/unix-path-resolve/tree/9ac1abf4cdda201a5d85a298292acb466690219b) | 1.0.2 | 2 | 1 | **3** | 2–5 | Separator and traversal normalization |
| 101 | [binary-stream-equals](https://github.com/mafintosh/binary-stream-equals/tree/078eee668bb6d4439e00854c577385860cf609e4) | 1.0.0 | 2 | 2 | **4** | 2–7 | Uneven chunking, EOF and error behavior |
| 102 | [same-data](https://github.com/mafintosh/same-data/tree/42cb43935fa90e5d1b351172cda703182d7e114f) | 1.0.0 | 1 | 1 | **2** | 1–4 | Nested values and deep equality |
| 103 | [mirror-drive](https://github.com/holepunchto/mirror-drive/tree/5f88beb7585f7797127f0c7609e30668ce1709a7) | 1.12.0 | 9 | 8 | **17** | 9–30 | Directory reconciliation, updates and deletions |
| 104 | [sub-encoder](https://github.com/holepunchto/sub-encoder/tree/ddac32f678f30fb73ee24484f0af79898414b942) | 2.1.3 | 2 | 2 | **4** | 2–6 | Key namespaces and range boundaries |
| 105 | [hyperdrive](https://github.com/holepunchto/hyperdrive/tree/14c3fa8c7977b3b0c329a176027b3b45328ecaf2) | 13.3.0 | 23 | 17 | **40** | 23–72 | Files, links, history, replication and resumable reads |

### P5. Development tools

Rebuild the compiler and type suites for literal toolchain parity.

| Rank | Dependency | Version or pin | Code days | Test days | Base days | Range | Focus |
|---:|---|---:|---:|---:|---:|---:|---|
| 106 | [typescript](https://github.com/microsoft/TypeScript/tree/c63de15a992d37f0d6cec03ac7631872838602cb) | 5.9.3 | 5,100 | 4,900 | **10,000** | 5,000–22,000 | Compiler, language service, emit and conformance suites |
| 107 | [undici-types](https://github.com/nodejs/undici/tree/61ec3531a64ffeec953a990c11735ff09455de4e/types) | 6.21.0 | 14 | 9 | **23** | 14–42 | Public HTTP type declarations and type tests |
| 108 | [@types/node](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/ccae7911e80cd11e8ea9f2bede18a38614fa0136/types/node/v20) | 20.19.33 | 190 | 120 | **310** | 180–610 | Node 20 declarations and positive and negative type tests |

## External services and tools

These items support the development workflow or provide external services. They remain outside the dependency totals. Days below are very rough standalone estimates for rewriting each tool and its tests if that is a separate goal. They have much lower confidence than the package estimates. Hosted services have no comparable source port. HyperDHT is already estimated above. Unix implementations are examples because the scripts do not pin a vendor.

| External source | Used for | Separate port days | Scope |
|---|---|---:|---|
| [Node.js 22.12+](https://github.com/nodejs/node) | Runtime | 10,000–40,000 | Keep as the reference runner. Estimate excludes V8 and separately listed libraries. |
| [HyperDHT network](https://github.com/holepunchto/hyperdht) | Network | N/A | Use the existing network. Protocol work is in hyperdht. |
| [quincemail.com](https://github.com/lispmeister/quince/blob/928495a/src/directory.ts) | Directory | N/A | Optional lookup and registration. Client source only. Server source unknown. |
| [OpenClaw](https://github.com/openclaw/openclaw) | Integration | 8,000–40,000 | Optional agent platform. Quince uses local HTTP. |
| [ClawHub](https://github.com/openclaw/clawhub) | Distribution | 700–4,000 | Optional skill registry. The daemon runs independently. |
| [npm CLI](https://github.com/npm/cli) | Build | 1,200–6,000 | Keep to install and run the original JavaScript suites. |
| [npm registry](https://registry.npmjs.org/) | Hosted service | N/A | Source of the pinned npm artifacts. No registry clone required. |
| [Git](https://github.com/git/git) | Source control | 5,000–18,000 | Retain for forks, branch history and revision pins. |
| [GitHub](https://github.com/lispmeister/quince) | Hosted service | N/A | Hosts releases, forks and workflows. There is no public service repository to fork. |
| [actions/checkout v4](https://github.com/actions/checkout) | CI | 35–120 | Keep the workflow action for source checkout. |
| [actions/setup-node v4](https://github.com/actions/setup-node) | CI | 60–220 | Keep for reference test jobs. |
| [action-gh-release v1](https://github.com/softprops/action-gh-release) | CI | 25–100 | Keep for release uploads. |
| [Bash](https://git.savannah.gnu.org/cgit/bash.git/) | Scripts | 1,800–6,500 | CLI wrapper, installation and live tests. |
| [Coreutils](https://git.savannah.gnu.org/cgit/coreutils.git/) | Scripts | 2,000–9,000 | Representative Unix file, path and text utilities. |
| [GNU grep](https://git.savannah.gnu.org/cgit/grep.git/) | Tests | 200–950 | Search logs and test responses. |
| [GNU sed](https://git.savannah.gnu.org/cgit/sed.git/) | Tests | 120–550 | Extract message IDs. |
| [GNU awk](https://git.savannah.gnu.org/cgit/gawk.git/) | Tests | 550–2,400 | Extract peer keys. |
| [GNU findutils](https://git.savannah.gnu.org/cgit/findutils.git/) | Tests | 300–1,300 | Find test files and run process cleanup with xargs. |
| [curl](https://github.com/curl/curl) | Scripts | 2,400–12,000 | Release downloads and local HTTP requests. |
| [GNU tar](https://git.savannah.gnu.org/cgit/tar.git/) | Installer | 350–1,800 | Read and write release archives. |
| [GNU gzip](https://git.savannah.gnu.org/cgit/gzip.git/) | Installer | 80–400 | Compression for tar archives. |
| [OpenBSD nc](https://github.com/openbsd/src/tree/master/usr.bin/nc) | Tests | 15–65 | Exercise the SMTP server over TCP. |
| [lsof](https://github.com/lsof-org/lsof) | Tests | 450–2,300 | Find processes using integration test ports. |
| [Python 3](https://github.com/python/cpython) | Tests | 16,000–70,000 | Optional test helpers for URL encoding and fixture IDs. |
