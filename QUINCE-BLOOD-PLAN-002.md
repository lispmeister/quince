# Quince Blood Plan 002 — Native mail and resumable attachments

**Feature completion plan** · 24 December 2026 · `blood-rewrite` · [HTML edition](QUINCE-BLOOD-PLAN-002.html)

**M11–M14 passed on 24 December 2026.** Two authorized native Quince accounts can exchange signed mail, transfer large files without putting the bytes in MIME, resume after a restart and continue exchanging mail during the transfer. See the [acceptance report](docs/native-acceptance.md) for the tested revisions, results and limits.

We estimated **2–4 hours for M11** and **6–12 hours for all four milestones** with the same parallel agent capacity as the port. These were elapsed-time forecasts. The [effort breakdown](#6-effort-and-sequencing) explains what they include.

## 1. Native baseline

[Plan 001](QUINCE-BLOOD-PLAN-001.md) established the native networking stack and mail service. The [verified build at f0a2876](https://github.com/lispmeister/quince/actions/runs/51594435813) runs without Node.js or a protocol sidecar. The [README comparison](BLOOD-README-COMPARISON.md) describes the user-visible gaps. This plan defines which gaps to close.

| Delivered | Evidence |
|---|---|
| M1–M3 · Encoding, identity and encrypted sessions | [Compact Encoding](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/compact-encoding/runner/README.md), [cryptographic vectors](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/crypto/README.md) and [Noise sessions](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/noise/README.md) against independent peers |
| M4–M6 · Transport and discovery | [UDX under loss and reordering](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/udx/README.md), [DHT lookup, signed registration and direct connections](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/dht/README.md) |
| M7–M8 · Connectivity across networks | [Isolated NAT tests](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/nat/README.md) and [blind relay fallback](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/relay/README.md) |
| M9–M10 · Native mail and agent access | [Signed SMTP with durable delivery](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/delivery/README.md), [inbox and queue](storage/README.md), [HTTP, SSE and POP3](agent/README.md), [supervised accounts](app/README.md) |

The baseline passed 254 tests on each Blood engine, Linux x86-64 and macOS ARM64 CI, and five local network namespace scenarios. The hosted Linux runner skipped the namespace lab. Those results cover the existing mail system. The [acceptance report](docs/native-acceptance.md) records the separate M11–M14 results.

## 2. Scope decisions

| Decision | User experience |
|---|---|
| **Preserve** | Standard local SMTP submission and POP3 retrieval, raw signed MIME, explicit mutual whitelisting, durable queues, direct delivery and encrypted relay fallback. |
| **Complete** | Native out-of-band attachments, transfer controls, typed and threaded mail, reliable search, peer administration, presence, introductions and documented CLI and HTTP workflows. |
| **Exclude** | Legacy Quince clients, JSON peer envelopes, JS account import, legacy CLI and API aliases, OpenClaw installation and integration. Use a separate native account directory. |
| **Omit** | Hyperdrive, Hyperswarm, Hypercore, Hyperbee, Hyperblobs, Corestore and RocksDB. Use the existing Blood networking libraries and local files. |
| **Defer** | Paid email stays on the [backlog](.tickets/qui-od03.md). Grok Bot support is a proposed enhancement after feature completion. |

Compatibility with ordinary SMTP and POP3 clients remains a requirement. Keep testing the underlying Holepunch wire protocols against upstream JavaScript and C implementations. A legacy Quince daemon is outside the native peer test matrix.

## 3. Blood foundations and toolchain

**Use the latest stable Blood release.** Run `blood update` daily and before building if that day's check was missed. Resolve the latest stable release in every CI run. Record `blood --version`, use the matching standard library and Blood skill, and rerun tests, interoperability checks, lint and release builds after upgrades. Record regressions in `tk` and the [porting log](BUGS-FOUND-DURING-PORTING.log).

The application already has discovery, reliable streams, encryption and private local storage. Extend those facilities with an independent transfer queue. Keep a single source of contact policy across both paths.

| Layer | Responsibility |
|---|---|
| Local clients | CLI, authenticated HTTP and server-sent events (SSE), SMTP submission and POP3 retrieval |
| Account | Identity, whitelist, aliases, signed mail, inbox, outbox, search and transfer records |
| Peer sessions | SMTP carries mail and small signed file offers. A separately negotiated encrypted stream carries file bytes. |
| Networking | HyperDHT, DHT-RPC, hole punching, blind relay, Protomux, Noise, SecretStream, UDX and Compact Encoding |
| Runtime | Blood standard library, OS sockets, polling, clocks, randomness and private files |

**Production readiness is separate.** Use disposable accounts and isolated networks for development. Keys and local mail are plaintext on disk. Blood's cryptography remains unaudited. Independent security review and validation are required before production use.

## 4. Mail and authorization contract

### Local mail clients

Keep the native account model. Run `quince ROOT init`, save settings with `configure`, then use `run`. Local services bind to IPv4 loopback. The configured username and the secret from `quince ROOT token` authenticate mail clients. HTTP uses the same credential as a bearer token. Keep the local plaintext interfaces private.

| Interface | Behavior that must survive every milestone |
|---|---|
| SMTP · 2525 | EHLO, AUTH PLAIN or LOGIN, one recipient per transaction, RSET, SIZE, 8BITMIME, CRLF and dot transparency. A submission 250 means durably queued. A peer DATA 250 means durably stored or an identical replay. Missing QUIT replies cannot undo acceptance. |
| POP3 · 1110 | USER/PASS, STAT, LIST, UIDL, RETR, DELE, RSET, NOOP, CAPA and QUIT. Keep message numbers stable within a session, count unstuffed bytes, and commit deletion only at QUIT against the original delivery generation. |
| HTTP · 8080 | Preserve identity, inbox, raw MIME, delete, send, queue and SSE. Return 202 and stable IDs after durable enqueue. Show subsequent delivery and file progress separately. |
| Mail content | Preserve ordinary text and MIME attachments within the 10 MiB signed message limit. Include final CRLF before signing new mail. Return the original signed bytes via raw HTTP and CLI. POP3 may need to add a final CRLF to older native messages. |

### Mutual whitelisting

1. **Resolve a name to a public key.** Store canonical keys per account. An alias, directory result, discovery record, file link or relay address never grants permission. Never redirect queued work when an alias changes.
2. **Require both sides to allow the other key.** The sender checks before enqueue and each attempt. The receiver authenticates the peer, checks before accepting mail and rechecks under the account lock before publication. Apply the same rule to file offers, requests, resumes and publication. A relay's contact list controls relay use only.
3. **Make revocation effective during a session.** Stop new requests, recheck at bounded chunk boundaries, close affected streams, block queued retries and prevent final publication. Keep completed inbox mail intact. A later explicit grant can resume eligible work after validation. An authenticated denial ends the attempt on every route.
4. **Keep introductions under user control.** Pending introductions grant no access. Explicit acceptance grants a local key only. Any delegated acceptance requires a separate, opt-in rule for a named introducer key. A revoked key cannot be silently reintroduced.

## 5. Implementation milestones

### M11 — Resumable out-of-band attachments

**First demonstration.** Alice selects `report.pdf` in her account's media folder. Bob receives one signed message with a pending file. The connection breaks halfway through. Bob restarts, retrieves only missing data and opens a verified file. Both accounts exchange a second message while the transfer is active.

The following is the proposed native protocol. The existing [transfer specification](spec/HYPERSWARM-TRANSFER-PROTOCOL.md) describes the original implementation. Use it for user scenarios only.

1. **Select and stage.** Support `quince:/media/report.pdf` in locally composed messages from the CLI, authenticated HTTP and SMTP. The CLI or API can authorize a file directly. For mail clients, a file staged for that recipient in advance supplies the explicit grant. Resolve references only during a deliberate local send, inside the account's media root. Never interpret a quoted or received URI as authorization to send a local file. Reject missing files, path traversal, symlinks and ambiguous names. Snapshot the source or detect replacement so retries always serve the offered bytes.
2. **Offer and deliver.** Negotiate a versioned file capability between native peers. Bind the transfer ID, message ID, sender and recipient keys, display name, size, chunk layout and content digest inside the signed body. Outer MIME headers alone are unsigned. Include a human-readable reference for ordinary clients. Store the offer and the mail durably before acknowledging. Show the message immediately with a separate pending attachment state.
3. **Transfer independently.** The recipient requests missing ranges on a separate authenticated session over the existing direct or relay route. Serve only files offered to that key. Stream bounded chunks under backpressure. Keep mail responsive by scheduling file work separately from the single incoming mail session. Use progress timeouts and reconnectable sessions so the current 30-second mail and 60-second relay budgets cannot strand a large file.
4. **Checkpoint and resume.** Verify chunks against authenticated metadata. Persist verified ranges only after the bytes are durable. On restart, revalidate the offer, peer grant and partial file. Request missing or invalid ranges only. Bound retries, disk usage and concurrency. Keep partial data private. Retain the source until a completion receipt, cancellation or expiry.
5. **Verify and publish.** Check size and whole-file digest, recheck authorization, then publish atomically under `media/<sender-key>/` without overwriting an unrelated file. Deduplicate repeated offers and completion receipts. Preserve the signed message exactly. Present the local path, size and status outside its signed bytes.
6. **Expose controls.** Provide `quince ROOT transfers`, `--all`, cancel and resume. Expose authenticated `GET /api/transfers`, per-transfer controls, protected `GET /media/<sender-key>/<name>` and SSE events with verified bytes and totals. Distinguish pending, active, interrupted, blocked, failed, cancelled and complete. A failed transfer must never trigger mail redelivery.

**Limits and fallback.** The offer counts toward the mail limit. The out-of-band file bytes do not. Keep small inline MIME attachments available. If a peer lacks the transfer capability, report the unsupported mode before promising delivery. Offer an explicit inline retry only if it fits. Never silently omit a file or upload it to a third party.

**Acceptance.** Deliver an empty file, multiple files and a file of at least 1 GiB with memory bounded independently of file size. Test direct and relayed delivery, lost acknowledgments, expired sessions, process death on both sides, disk exhaustion, source replacement, corruption, duplicate filenames, cancellation and revocation. Measure requested ranges, peak memory and concurrent mail delivery. A clean restart must skip durable verified chunks. Only a verified final file may be served.

### M12 — Mail semantics and agent workflows

**Depends on** the mail contract in section 4 and the M11 offer format for file-aware views. Search, validation and mail client tests can start while M11 is in progress.

- **Stop silent data loss first.** Reject unsupported send fields and filter names with a clear 4xx response until supported. Preserve `contentType`, `messageType` and `inReplyTo` on HTTP submission. Carry Content-Type, X-Quince-Message-Type, In-Reply-To and References through submission, delivery and retrieval. Validate header values and keep original MIME bytes intact.
- **Make selection reliable.** Implement `from`, `subject`, `q`, `type`, `thread`, `in-reply-to` and `after`. Match threads by Message-ID, parent or References. Search decoded text and exclude attachment bytes. Apply filters before counting and paginating with `limit` and `offset`. Use stable ordering and a rebuildable local index. Retain the receipt timestamp, sender key and verification result with the record. Distinguish missing historical metadata from known values.
- **Finish the client experience.** Expose parsed text, headers and attachment state separately from raw MIME. Keep queue inspection, retries, SSE and deletion consistent across processes. Allow explicit cancellation of queued mail, including confirmed bulk cancellation. Reconcile after event replay expires or the service restarts.

**Acceptance.** Run the [review-request scenario](README.md#agent-use-case-pr-review-swarm) through two native accounts. A request and a typed reply form one thread. All seven negative filters return zero matches. Verify combined filters, pagination, a rebuilt index and a restart. Exercise an ordinary SMTP client and POP3 client with Unicode, dot-only lines, long messages and both attachment modes. Compare raw signed bytes before and after retrieval.

### M13 — Peer management, presence and introductions

**Depends on** the canonical key and revocation rules in section 4. Share M11 capability negotiation and M12 event delivery. Contact administration can proceed independently once those interfaces are agreed.

- **Manage peers.** Provide CLI and authenticated HTTP actions to list, add, revoke and inspect peers. Bind each grant to the selected public key, show the key before replacing an alias, and report blocked mail or transfers after revocation. Keep direct key exchange and private bootstrap independent of public services.
- **Exchange capabilities and presence.** Tell authorized peers which message types, file protocol versions and sizes are supported. Show last contact, reachable or unknown state, and available, busy or away status. Expire stale presence and publish changes through SSE. A discovery record alone cannot prove the peer is online.
- **Support introductions.** Sign the introducing key, target, proposed peer key, expiry and unique request ID. Verify origin, intended recipient, freshness and replay protection. Store pending requests. Expose accept and reject controls and explicit per-introducer delegation, disabled by default.
- **Make directory use optional.** Support opt-in lookup, listing and withdrawal through a configured directory. Show the returned key for approval. Keep registration, automatic lookup and publication off by default. Test against a local fixture. Operating a public directory is outside this estimate.

**Acceptance.** With three native accounts, prove that a new peer cannot exchange mail or files until both grants exist. Test a valid introduction, rejection, expiry, replay, forged identity, delegated acceptance, alias replacement and revocation during a resume. A directory outage must leave known-key delivery working. Unapproved peers must receive neither presence nor file metadata.

### M14 — Feature completion and release verification

**Depends on** M11, M12 and M13 passing their acceptance tests together. Run a separate review of cross-feature behavior, fix regressions, then repeat the release checks in section 8.

Make the native quick start, CLI help, configuration example, HTTP reference, SMTP and POP3 setup, and file-transfer guide agree with the executable. Explain initial setup, identity backup, empty default routes, private seeds, public DHT opt-in, token handling, permission changes and failed transfers. Clearly label reference-only material.

**Acceptance.** Starting with a clean installation, two users following only the native guides can configure a route, exchange and revoke keys, submit, find and retrieve signed mail, resume an interrupted file, and inspect failures. A third user can join by an approved introduction. Publish the evidence and remaining limitations with the tested revisions.

## 6. Effort and sequencing

**Planning basis.** [Plan 001](QUINCE-BLOOD-PLAN-001.md#6-overall-revised-effort) estimated 455–878 human person-days for the original port. The branch went from [parallel planning](https://github.com/lispmeister/quince/commit/f3c22ba) to [packaged native acceptance](https://github.com/lispmeister/quince/commit/44303ab) in about 4 h 22 min and through [review fixes and passing CI](https://github.com/lispmeister/quince/actions/runs/51593603091) in about 5 h 23 min. The [first mail integration](.tickets/qui-34sm.md) took about 19 minutes from ticket creation. The [service and release round](.tickets/qui-oiv8.md) took about 47 minutes. These intervals overlap and include parallel work.

The estimates below assume one coordinator, up to three parallel implementers, the existing Blood libraries, ordinary CI availability and disposable local fixtures. Count elapsed time per milestone, including integration and testing. The total adds the milestone ranges without assuming additional overlap between milestones. M12–M14 are new planning estimates with less evidence than M11.

| Milestone | Main uncertainty | Elapsed hours |
|---|---|---|
| M11 · Resumable attachments | Concurrent mail, interrupted writes and relay reconnection | 2–4 |
| M12 · Mail and agent workflows | MIME edge cases, search and historical metadata | 1–2 |
| M13 · Peers and trust | Authorization races, introductions and directory integration | 2–4 |
| M14 · Final verification | Cross-feature review, fixes, client tests and packaging | 1–2 |
| **Feature completion** | **M11–M14 combined** | **6–12** |

### M11 work split

First agree on a versioned offer, transfer states, acknowledgment rules and a test fixture. Then split work across three parallel contributors. The coordinator owns integration and the end-to-end failure tests.

| Owner | Work | Estimated minutes |
|---|---|---|
| Coordinator | Offer, framing and state contract | 15–25 |
| Network | Streaming, chunk verification and backpressure | 20–40 |
| Storage | Checkpoints, recovery and atomic publication | 20–40 |
| Clients | CLI, authenticated HTTP, progress and SSE | 20–40 |
| Coordinator and network | Integrate routing, concurrent mail and relay recovery | 30–60 |
| Team | Fault injection, interruption and restart tests | 30–60 |
| Independent reviewers and coordinator | Review, fixes and cross-platform CI | 30–60 |

**Cumulative M11 targets.** Demonstrate direct resume in 30–60 minutes, integrate the user workflow in 1–2.5 hours and finish review and CI in 2–4 hours. Parallel tasks and early test work overlap. Allow up to 6 hours for M11 if compiler issues or relay scheduling require another pass. That raises the overall upper planning bound to 14 hours if the other milestones stay within range.

Re-estimate after the first direct restart and the first relayed transfer with concurrent mail. Record elapsed time, retries, peak memory and bytes resent. A single port provides limited forecasting evidence. External audits, public services, long soak tests and deferred features have separate budgets.

## 7. Repository and execution workflow

Keep the ten [Git submodules](.gitmodules) flat under `deps/`. Each fork retains upstream history, licenses, reference code and tests. The parent records exact commits. Build new Quince-specific transfer and mailbox code in the application workspace. Extend a dependency only when its reusable protocol behavior needs to change.

| Layer | Forks on `blood-port` |
|---|---|
| Wire encoding and identity | [compact-encoding](https://github.com/lispmeister/compact-encoding/tree/blood-port), [hypercore-crypto](https://github.com/lispmeister/hypercore-crypto/tree/blood-port) |
| Encrypted sessions | [noise-curve-ed](https://github.com/lispmeister/noise-curve-ed/tree/blood-port), [noise-handshake](https://github.com/lispmeister/noise-handshake/tree/blood-port), [hyperswarm-secret-stream](https://github.com/lispmeister/hyperswarm-secret-stream/tree/blood-port) |
| Transport and routing | [libudx](https://github.com/lispmeister/libudx/tree/blood-port), [dht-rpc](https://github.com/lispmeister/dht-rpc/tree/blood-port), [hyperdht](https://github.com/lispmeister/hyperdht/tree/blood-port) |
| Multiplexing and relay | [protomux](https://github.com/lispmeister/protomux/tree/blood-port), [blind-relay](https://github.com/lispmeister/blind-relay/tree/blood-port) |

Use `git submodule update --init --recursive` without `--remote`. Check the recorded pin before switching a fork to `blood-port`. Test, commit and push the fork before updating the parent pin. Reproduce the result in a clean recursive checkout. Keep library tests in their forks and cross-library fixtures in `interop/`.

Track branch work in `tk`. Split each milestone into independently testable tickets with explicit dependencies. Run `tk ready`, inspect each ticket before starting, and commit its notes and closure with its changes. Use separate worktrees for parallel edits and a single integration owner. Append any newly discovered JavaScript or native defects and their resolutions to [BUGS-FOUND-DURING-PORTING.log](BUGS-FOUND-DURING-PORTING.log).

## 8. Definition of feature completeness

A milestone closes when its demonstrated behavior and regression tests agree. The native release is feature-complete when all four milestones pass together on a clean checkout.

| Check | Evidence to retain |
|---|---|
| Toolchain and protocols | Record compiler version and all pins. Run `blood test --engine vm`, `blood test --engine native`, `blood check`, `blood lint` and the [interoperability suites](.github/workflows/blood.yml). Test both directions against upstream peers where applicable. |
| Mail clients and agents | Exercise real SMTP and POP3 clients, CLI, authenticated HTTP and SSE against two native accounts. Verify authentication, CRLF, signatures, durable acceptance, duplicate suppression, retry, search and stable deletion across concurrent access. |
| Files under failure | Demonstrate an interrupted large transfer on direct and relayed routes while mail continues. Compare sent and received digests. Check requested ranges, bounded memory, restart, cancellation, revocation and cleanup. |
| Network and trust | Repeat the [five isolated gateway scenarios](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/nat/README.md), then exercise attachment resume across route changes. Test unlisted keys, forged introductions and revoked grants. Record local results for any hosted namespace skip. |
| Distribution | Run [release build, package and smoke checks](release/README.md) on Linux x86-64 and macOS ARM64. Verify build receipts, archive checksums, installation, restart and delivery with JavaScript absent from PATH. |
| Review | Independently review authorization, recovery and resource bounds. Resolve release-blocking defects, link regression tests, verify guides and document limitations. Keep production security sign-off separate. |

## 9. Backlog and proposed enhancement

**Paid email · backlog.** [Ticket qui-od03](.tickets/qui-od03.md) covers future paid intake, triage, acceptance, rejection and gate rules. No paid-email service or payment flow is required for M14. A payment must never authorize a peer.

**Grok Bot · proposed enhancement.** After M14, evaluate a separate adapter using the authenticated local HTTP API and SSE. Start with reading authorized inbox events and drafting replies. Define explicit user consent, data sharing, credential isolation and send permissions before connecting an external service. Keep ordinary Quince use independent of the bot. This proposal has no implementation commitment or estimate.

**First implementation step.** Define the M11 offer and resume contract, then prove a single interrupted direct transfer between two mutually whitelisted native accounts. Use that result to validate the estimate before expanding to relays and concurrent mail.
