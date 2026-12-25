# Plan 002 acceptance · native Quince

24 December 2026 · [Plan 002](../QUINCE-BLOOD-PLAN-002.md) · [Verification ticket](../.tickets/qui-w4bp.md)

This is a historical record of the acceptance run. The [current compiled test suite](../e2e/README.md) replaces the earlier drivers.

## What users can do

| Milestone | Demonstration |
| --- | --- |
| M11 · [Attachments](native-files.md) | Receive signed mail before a separate file finishes, resume verified chunks after both services die and use the final path without changing signed MIME. |
| M12 · [Mail and agents](../agent/README.md) | Submit through SMTP or HTTP, read with POP3, CLI or HTTP, follow typed replies, filter and page the inbox, rebuild the index and reconcile queued work after a restart. |
| M13 · [Peers](native-peers.md) | Approve keys independently, replace a local alias without redirecting queued work, approve or reject introductions and use opt-in presence and a private directory. |
| M14 · [Installation](../release/README.md) | Use a clean archive with no JavaScript on PATH to configure, grant, send, inspect, revoke and retrieve mail and files. |

## Release evidence

The first local M11 demonstration and relay measurements took about 25 minutes. The [integration record](../.tickets/qui-9tuc.md) captures the revised estimate at that point. From kickoff through the passing cross-platform release run took about 64 minutes with parallel contributors. This elapsed time includes review fixes and overlapping CI runs.

The [tested source at 101ea34](https://github.com/lispmeister/quince/tree/101ea343e75151302e72c6709b3543d69a12333d) passed [Linux x86-64](https://github.com/lispmeister/quince/actions/runs/51617347829/job/159544281567) and [macOS ARM64](https://github.com/lispmeister/quince/actions/runs/51617347829/job/159544281145). [Run 51617347829](https://github.com/lispmeister/quince/actions/runs/51617347829) retained archives and adjacent checksums. Both manifests identify a clean checkout, Blood 0.0.22, the same ten pins and Blood source digest `f6bcadeb4c3ce2e2ec85b235fda4b18674ea754ac17449b766fdb2155500553e`.

| CI archive | SHA-256 |
| --- | --- |
| `quince-linux-x86_64.tar.gz` | `29c2ad2a222d8e36281170fd1e1dfca8972aea4d4ca7311d6442e7dc3909d16e` |
| `quince-macos-arm64.tar.gz` | `0543ec8b281c9ccb0247e4a074be6de2ea66cb9eb4b70990e67e83d94c1f2fc0` |

Checked archive and contents checksums, target, binary digest, pin values and source digest after download. The clean Linux checkout produced byte-identical archives on two packaging runs with one tested binary. Independent compilations can produce different executable digests even with the same source and toolchain. Each build has its own receipt. These checks do not establish the publisher's identity.

Both Blood engines passed **279 of 279** workspace tests in the clean recursive Linux checkout. `blood check` passed and `blood lint` reported zero findings. The [interop workflow](../.github/workflows/blood.yml) exercises the pinned libraries with independent JS and C peers. This includes 73 Compact Encoding tests and 799 utility fixtures.

The library runs include 92 identity and hashing checks, 436 Noise payload cases, UDX loss and reordering, isolated DHT handshakes and relay traffic in both directions. The mail suite passed six MIME tests, 116 storage checks, 238 file-store calls and seven delivery tests. The release executable passed nine agent scenarios, seven SMTP peer scenarios, six file protocol scenarios and five peer-store scenarios.

## Resumption measurements

[The supervised test](https://github.com/lispmeister/quince/blob/101ea343e75151302e72c6709b3543d69a12333d/interop/app/transfers.py) sends a report, empty file and memo in one message, replaces the selected source, kills both services, revokes permission, checks the sender alone, restarts the recipient and restores permission. It verifies the complete SHA-256, unchanged signed MIME, inbox counts, protected byte ranges and release of the source snapshot. It queues a second message in each direction during recovery.

| Linux run | Durable bytes when stopped | Verified bytes at next two mail deliveries | Time including restart | Peak child RSS |
| --- | ---: | ---: | ---: | ---: |
| 64 MiB · installed archive | 23,330,816 | 30,408,704 and 67,108,864 | 3.47 s | 28.2 MiB |
| 128 MiB · installed archive, disk | 45,613,056 | 48,234,496 and 93,323,264 | 11.07 s | 28.4 MiB |
| 1 GiB · clean checkout, tmpfs | 359,137,280 | 372,768,768 and 464,519,168 | 41.27 s | 28.6 MiB |

The 64 MiB reverse message arrived at completion. Both larger runs delivered both directions before completion. RSS is the largest child process observed by the fixture. The measurement excludes filesystem caches and does not sum processes. Times describe disposable local networks.

The 1 GiB file matched `9b15ca6da22e7f5c6d07cf7df5547fb1a636b1297a838971e2f6a16f71c40de7`. The recipient logged 9 direct sessions after restart, including the small files and outgoing mail.

[The wire fixture](https://github.com/lispmeister/quince/blob/101ea343e75151302e72c6709b3543d69a12333d/interop/delivery/files.mjs) interrupted both processes after 524,288 durable bytes. The missing 1,048,629 bytes used 1,050,483 unique encrypted payload bytes, including controls and framing. A lost final receipt cost 190 bytes on retry with zero file data. The test counts unique UDX sequence numbers so retransmitted packets are excluded. A separate six-second stall timed out and only the remaining chunk was requested at 32 kB/s.

The hosted Linux runner skipped the namespace lab. All five [isolated gateway scenarios](https://github.com/lispmeister/quince/blob/101ea343e75151302e72c6709b3543d69a12333d/interop/nat/README.md) passed locally on Linux x86-64. With direct traffic blocked, the 256 MiB relay transfer delivered other mail at 50,331,648 bytes. Revocation stopped progress at 50,855,936 bytes. After switching the gateways to stable mappings and granting access again, direct delivery resumed under the same ID. Both receipts and the SHA-256 comparison passed.

The [store tests](https://github.com/lispmeister/quince/blob/101ea343e75151302e72c6709b3543d69a12333d/interop/store/transfers.mjs) exercise real short writes using a file-size limit, a changed source, corrupt chunks, conflicting names, interrupted publication, replay, quota and cancellation. The [client workflows](https://github.com/lispmeister/quince/blob/101ea343e75151302e72c6709b3543d69a12333d/interop/agent/workflows.py) cover interrupted batch selection, live snapshot exclusion, expired grants, failed queue writes and repeated SMTP submission with the same grant.

## Mail and peer acceptance

- [Two-account review](https://github.com/lispmeister/quince/blob/101ea343e75151302e72c6709b3543d69a12333d/interop/agent/search.mjs) verifies typed replies, parent and ancestor matching, all seven negative filters, combined queries, stable pagination, index recovery, restart and byte-for-byte MIME. Historical receipt facts remain unknown. Named MIME parts stay out of body search, including continued Unicode filenames.
- [Client checks](https://github.com/lispmeister/quince/blob/101ea343e75151302e72c6709b3543d69a12333d/interop/agent/verify.mjs) and Python SMTP/POP3 clients verify authentication, Unicode, dot transparency, long content, both attachment modes, message numbering, deletion on QUIT and generation checks across concurrent clients. HTTP selection of a 128 MiB file permits simultaneous POP3 and ordinary mail submission. Queue and file events reconcile after replay expiry.
- [Three accounts](https://github.com/lispmeister/quince/blob/101ea343e75151302e72c6709b3543d69a12333d/interop/app/peering.py), [peer storage](https://github.com/lispmeister/quince/blob/101ea343e75151302e72c6709b3543d69a12333d/interop/store/peers.mjs) and [private directory](https://github.com/lispmeister/quince/blob/101ea343e75151302e72c6709b3543d69a12333d/interop/app/directory.py) verify mutual permission, denial before approval, alias replacement, rejection, expiry, forged or replayed introductions, explicit delegation, withdrawal after restart, stale presence and known-key delivery through a directory outage.
- [Installed smoke](../release/smoke.sh) checks a damaged archive, example configuration, signed delivery, search, separate file receipt and restart. Additional installation checks used the actual installed Linux executable for peering, directory, transfer, agent and Python client tests. A restored private account retained its public key, token, alias, queued mail and snapshot. Revocation blocked both jobs. Cancellation released the snapshot.

## Independent review and fixes

| Finding | Resolution and regression |
| --- | --- |
| Stalled recovery and a sender left active after process death | [Lease and progress timers](../.tickets/qui-9d9d.md) with a 32 kB/s link and a genuine idle timeout |
| Unowned staged files, stalled local mail and retained chunk hashes | [Durable grants](../.tickets/qui-dm02.md), [bounded HTTP selection](../.tickets/qui-shxg.md) and [terminal cleanup](../.tickets/qui-kd4e.md) |
| Concurrent mail competing with a file session | [Per-destination scheduling](../.tickets/qui-sgis.md) with two-way delivery during a large transfer |
| Sender revocation between SMTP DATA and 354 | [Recheck grants](../.tickets/qui-lyz9.md) before refill, with [positive final receipt coverage](https://github.com/lispmeister/quince/blob/101ea343e75151302e72c6709b3543d69a12333d/interop/delivery/peer.mjs) |
| Lost presence withdrawal and stale manual contacts | [Durable withdrawal retry](../.tickets/qui-ciy9.md) and independent contact times |
| Attachment text selected as body, missed event notifications | [RFC 2231 continuations and cache invalidation](../.tickets/qui-14wr.md), [URL-decoded subscriptions](../.tickets/qui-tuu1.md) and [fixture cleanup](../.tickets/qui-s7r6.md) |

See the [file review](../.tickets/qui-un2o.md), [cross-feature review](../.tickets/qui-o5p5.md) and [porting log](../BUGS-FOUND-DURING-PORTING.log) for reproduction details.

## Reproduce the large runs

See [the native driver and isolated network lab](../e2e/README.md) for current commands. The earlier acceptance commands and measured fixtures are preserved at [the reviewed source revision](https://github.com/lispmeister/quince/tree/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop).

## Limits

Use disposable private accounts pending independent production security review. Mail, credentials and keys are stored in plaintext on disk. Keep local client ports on loopback. Peers must grant each other access and have a working route. Tests used local and isolated IPv4 networks. Public DHT deployment, operating a public directory and long-duration soak testing were outside this verification.

Only the signed MIME body is covered by the message signature. Treat outer headers as metadata. Mail including the manifest is limited to 10 MiB. Up to 32 attachments can include 4 GiB total of separate files. The source must be reachable and the route must sustain a chunk within a bounded session. The account budget is 16 GiB and 4,096 reserved or retained files. The local HTTP service permits one file selection at a time.

Legacy Quince accounts and peers, Hyperdrive and OpenClaw are outside the native product. Paid email remains [backlogged](../.tickets/qui-od03.md). Grok Bot remains a proposal.

## Tested dependency revisions

| Submodule | Commit |
| --- | --- |
| `blind-relay` | [45d1a54a2e5e67d6ce1cc6f0ddffca7923d58a10](https://github.com/lispmeister/blind-relay/commit/45d1a54a2e5e67d6ce1cc6f0ddffca7923d58a10) |
| `compact-encoding` | [1ce8eb9946418960a1d54c1bd02ee74698e50cfd](https://github.com/lispmeister/compact-encoding/commit/1ce8eb9946418960a1d54c1bd02ee74698e50cfd) |
| `dht-rpc` | [3b0e4512158d993b43fab990b0774dc83b8d13c7](https://github.com/lispmeister/dht-rpc/commit/3b0e4512158d993b43fab990b0774dc83b8d13c7) |
| `hypercore-crypto` | [798140f412523491ed83723eedb0b27a5565796f](https://github.com/lispmeister/hypercore-crypto/commit/798140f412523491ed83723eedb0b27a5565796f) |
| `hyperdht` | [e2228987568bf9d6151f78b2e8372b6ce9818749](https://github.com/lispmeister/hyperdht/commit/e2228987568bf9d6151f78b2e8372b6ce9818749) |
| `hyperswarm-secret-stream` | [10650451186cfb89f34214569364bda6086653c8](https://github.com/lispmeister/hyperswarm-secret-stream/commit/10650451186cfb89f34214569364bda6086653c8) |
| `libudx` | [f36c77261fad8362181fe53aa3ed22c6ab64a75a](https://github.com/lispmeister/libudx/commit/f36c77261fad8362181fe53aa3ed22c6ab64a75a) |
| `noise-curve-ed` | [4575ef69ad0e06f79a9b602133bac2f4bb15f238](https://github.com/lispmeister/noise-curve-ed/commit/4575ef69ad0e06f79a9b602133bac2f4bb15f238) |
| `noise-handshake` | [3475024cdd993d0af01f1152f5b60d3a3a9e2783](https://github.com/lispmeister/noise-handshake/commit/3475024cdd993d0af01f1152f5b60d3a3a9e2783) |
| `protomux` | [0cba0949f7fa93f6a89fc9bf8c4b202dbb390943](https://github.com/lispmeister/protomux/commit/0cba0949f7fa93f6a89fc9bf8c4b202dbb390943) |
