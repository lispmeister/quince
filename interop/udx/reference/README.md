# Linux UDX reference baseline

Run from the Quince root with Git, Bash, Node.js, npm, GCC, CMake 3.25+, Ninja and GNU `timeout` installed. The script downloads the reference sources and packages from GitHub and npm, builds in a temporary directory, runs the upstream tests, and removes that directory.

```sh
interop/udx/reference/run.sh
```

Use a host with IPv4 and IPv6 loopback and working localhost resolution. Run one copy at a time. The C tests reuse fixed UDP ports 8000–8015, 8081–8084 and 8100–8115. The script serializes CTest and uses a Debug build to enable assertions. C17 avoids GCC 16's C23 interpretation of the old-style callback declarations in the upstream drop tests.

## Source verification

The [Quince lockfile](../../../package-lock.json) and [dependency assessment](../../../spec/BLOOD-DEPENDENCIES.md) agree on the UDX versions. The runner checks each Git revision and compares the npm package's CMake file byte for byte with the tagged source.

| Component | Source and selection |
|---|---|
| udx-native | npm `1.19.2`, installed with `npm ci` and the lockfile integrity check. Git [v1.19.2](https://github.com/holepunchto/udx-native/blob/636d838d1ae8061d7eee635d0406c62b1276a2df/CMakeLists.txt) requests `libudx#25b063b`. |
| libudx | The short hash resolves to [25b063b9f708e7990383446a65280b32c56325ae](https://github.com/holepunchto/libudx/blob/25b063b9f708e7990383446a65280b32c56325ae/CMakeLists.txt). This build requests libuv 1.48.0. |
| libuv | [v1.48.0](https://github.com/libuv/libuv/tree/e9f29cb984231524e3931aa0ae2c5dae1a32884e) supplies the C reference's event loop. |

The C tests exercise the source build. The Node stream tests exercise the prebuilt Linux addon from the locked npm tarball with its matching upstream tests. The build files establish the intended source revisions. The npm binary's build provenance has not been independently reproduced.

## Results on 24 December 2026

Linux x86-64, GCC 16.2.1, CMake 4.5.2, Ninja 1.13.2, Node.js 26.15.1 and npm 11.17.0. Test tools are cmake-fetch 1.6.0 and brittle 3.19.1.

- [C suite](https://github.com/holepunchto/libudx/blob/25b063b9f708e7990383446a65280b32c56325ae/test/CMakeLists.txt) passed all 24 enabled tests. Upstream disables `stream-write-read-perf` and leaves the multicast source out of the list.
- [Node stream suite](https://github.com/holepunchto/udx-native/blob/636d838d1ae8061d7eee635d0406c62b1276a2df/test/stream.js) passed 27 tests and 114 assertions. Other JavaScript suites and Bare tests were outside this baseline.

## Cases to carry into M4

| Upstream case | Behavior exercised |
|---|---|
| C `stream-write-read-force-drop` | [Simulated send pressure](https://github.com/holepunchto/libudx/blob/25b063b9f708e7990383446a65280b32c56325ae/src/udx.c#L1649-L1655) returns `UV_EAGAIN` on alternating send attempts. The test compares hashes after 50 MiB. This does not simulate loss after transmission. |
| C `stream-write-read-and-drop-probes` | [Suppress MTU probes](https://github.com/holepunchto/libudx/blob/25b063b9f708e7990383446a65280b32c56325ae/src/udx.c#L1330-L1334), check the 10 MiB transfer hash and verify the sender stays at the base MTU. |
| Node `out of order packets` | A loopback proxy delays packets randomly by up to 999 ms. The receiver checks the ordered concatenation of 1,000 writes. Actual reorder patterns vary by run. |
| Node `out of order reads but can destroy (memleak test)` | Drop the first packet, then destroy both streams with pending out-of-order state. This checks teardown. End-to-end recovery from data loss needs separate coverage. |

These results establish upstream behavior for comparison. Blood interoperability, controlled loss rates and deterministic reordering still need M4 tests.
