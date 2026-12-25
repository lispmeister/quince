# Quince code review at 71aa396

Reviewed 24 December 2026 on `blood-rewrite` under [qui-1vmv](../.tickets/qui-1vmv.md). All line references are to `71aa3969792f01dcf07d6bd69e377e865af9b167` or its pinned dependency commits.

## Resolution on 25 December 2026

All 20 findings and three distribution and CI observations have been addressed on `blood-rewrite`. The [porting log](../BUGS-FOUND-DURING-PORTING.log) records the fixes and regression results. The findings and recommendations below describe the original revision.

| Area | Closed tickets |
| --- | --- |
| Native | [N01](../.tickets/qui-jqkz.md), [N02](../.tickets/qui-lytj.md), [N03](../.tickets/qui-t6fc.md), [N04](../.tickets/qui-d8tj.md), [N05](../.tickets/qui-zhmh.md), [N06](../.tickets/qui-92xd.md), [N07](../.tickets/qui-crsh.md), [N08](../.tickets/qui-oxzo.md), [N09](../.tickets/qui-lxoa.md), [N10](../.tickets/qui-cfy1.md), [N11](../.tickets/qui-y9os.md), [N12](../.tickets/qui-0zpu.md), [N13](../.tickets/qui-h21s.md), [N14](../.tickets/qui-ps6t.md) |
| JavaScript | [J01](../.tickets/qui-yx0k.md), [J02](../.tickets/qui-ttrj.md), [J03](../.tickets/qui-p9ja.md), [J04](../.tickets/qui-poro.md) |
| Shell harness | [T01](../.tickets/qui-8gsc.md), [T02](../.tickets/qui-sfdu.md) |
| CI and packaging | [C01](../.tickets/qui-hl42.md), [C01 follow-up](../.tickets/qui-oq0f.md), [C02](../.tickets/qui-2m1o.md), [C03](../.tickets/qui-0882.md) |

## Original release recommendation

**Fix N01 before release.** After a user archives a file, an older email can silently open a different attachment. Next, address recovery and delivery failures, especially restored media and transfers that retry indefinitely. **Avoid the archived shell harness until T01 is fixed.** Its cleanup can stop unrelated services.

| Scope | P1 high | P2 medium | P3 low | Total |
| --- | ---: | ---: | ---: | ---: |
| Native application and dependency ports | 1 | 9 | 4 | 14 |
| Archived JavaScript client | 0 | 3 | 1 | 4 |
| Archived shell tests | 1 | 0 | 1 | 2 |

P1 means a silent wrong result or serious disruption. P2 means a broken workflow, persistent failure or unreliable operation. P3 covers incorrect status, edge cases and documentation gaps. These findings are open. The three CI and distribution observations below are separate from the totals.

## P1 · Attachment integrity

### N01 · An older email can download a newer file

[Transfer view](../agent/files.blood#L20) · [Name selection](../storage/transfers_publish.blood#L95) · [Media lookup](../storage/transfers_publish.blood#L147)

Two independent reviewers reproduced this, and a fresh release build reproduced it again. Receive `report.pdf`, move the file out of `media` as the [file guide](native-files.md#L107) recommends, then receive different bytes with the same name from the same sender. The first download went from HTTP 200 with `first version`, to 404 after the move, to HTTP 200 with `other version`. Both message details showed `complete` and the same path.

A completed checkpoint keeps its path after the file moves. Publication reuses a free name, and the media handler accepts any matching current publication for that sender and path. Give each download a stable transfer identity, verify the corresponding generation and clear stale paths. Test both a fresh lookup of the old message and an already saved URL. Neither should ever return the second transfer's bytes.

## P2 · Files and delivery

### N02 · Restored media loses HTTP access and falls out of the quota calculation

[Backup instructions](../app/README.md#L45) · [File stamp](../storage/transfers.blood#L391) · [Lookup](../storage/transfers_publish.blood#L147) · [Retained files](../storage/transfers.blood#L237)

Stop the account, copy its tree preserving modes and timestamps, verify its identity and start only the restored agent. The same completed attachment returned 200 before the copy and 404 afterward. Its bytes, path and completion record survived. The saved stamp includes device, inode and ctime, which change on copy. Inspection shows the same mismatch also excludes the file from quota accounting. Add a restore operation that verifies the bytes against the original digest before updating the stamp. Check both intact and changed copies, downloads and retained byte counts.

### N03 · Sender cancellation leaves the receiver retrying indefinitely

[Cancellation](../storage/transfers.blood#L344) · [Snapshot lease](../storage/transfers.blood#L130) · [Sender](../delivery/files.blood#L101) · [Retry loop](../app/file_service.blood#L84)

Enqueue a message with `--file`, cancel its outgoing transfer, then flush. Mail arrived. Two recipient fetch attempts left the transfer `interrupted` with zero verified bytes while the sender reported `cancelled`. Cancellation removes the hash file. Every lease failure returns a temporary yield, including the missing file. In a separate run, cancelling after delivery produced three unsuccessful automatic attempts. Distinguish an unavailable snapshot from a busy sender. Test cancellation before and after mail delivery and confirm that permanent failures stop automatic retries while preserving the mail.

### N04 · A file sent to the same account can never arrive

[Inbox admission](../storage/inbox.blood#L85) · [Checkpoint collision](../storage/transfers.blood#L282) · [Registration](../storage/transfers.blood#L313)

Grant the account its own key. Ordinary mail arrived, while the same direct send with `--file` returned exit 75 and the listener exited 1. Supervised delivery also retried three times without an inbox entry. The outgoing checkpoint already occupies the incoming transfer ID. The receiver rejects that direction conflict on every attempt. Handle local delivery explicitly or reject this selection before queuing. Verify ordinary self-mail still works and no undeliverable snapshot is left behind.

### N05 · An idle manual mail worker blocks attachment fetches

[Manual worker](../app/outgoing.blood#L96) · [Fetch](../app/file_service.blood#L21) · [Lock](../storage/settings.blood#L65)

Deliver an offer from A to B. Start an empty `worker` on B for A. B's manual `fetch` failed before contacting A. Stopping only the worker made the same fetch to the same listening socket succeed. The worker holds the destination lock across idle polling. Limit it to active delivery and test simultaneous polling and manual fetches while retaining single-session exclusion.

## P2 · Peer services

### N06 · Idle listeners can reject the first connection after a grant

[Manual listener](../app/network.blood#L104) · [Serve loop](../app/main.blood#L192) · [Relay pair](../app/network.blood#L159)

Start `serve`, wait for readiness, then allow the sender. The first send exited 75 and queued, the second exited 0 and arrived. The first job remained queued. A relay control open after an equivalent grant failed, then succeeded 150 ms later. Both paths capture the list before waiting for a connection, for up to 30 seconds directly or 60 seconds on the relay. Consult current grants when accepting a peer. Assert the first new connection after a grant works. This test established a delay in recognizing grants. It did not demonstrate delivery after revocation.

### N07 · A lost discovery reply defeats the built-in retries

[HyperDHT reply](https://github.com/lispmeister/hyperdht/blob/e2228987568bf9d6151f78b2e8372b6ce9818749/negotiated.blood#L215) · [Next phase](https://github.com/lispmeister/hyperdht/blob/e2228987568bf9d6151f78b2e8372b6ce9818749/punch.blood#L74) · [Client retries](https://github.com/lispmeister/hyperdht/blob/e2228987568bf9d6151f78b2e8372b6ce9818749/direct_client.blood#L107)

With two supervised accounts and an isolated HyperDHT 6.29.0 seed, the control delivered immediately. Losing only the recipient's first routed handshake reply left the inbox empty during that attempt. Both repeated requests went unanswered and the sender scheduled a mail retry. The recipient has already begun waiting for hole-punch messages. Preserve the reply for the same exchange through that transition. Add the lost-reply case to the maintained-registration tests, separate from the direct-listener case.

### N08 · Brief storage contention can terminate a private bootstrap server

[Bootstrap refresh](../app/bootstrap.blood#L17) · [Contact loading](../storage/contacts.blood#L9) · [Lock timeout](../storage/files.blood#L57)

Start a disposable seed and hold its account directory lock for three seconds. The process exited 1 after about 2.3 seconds, losing in-memory registrations. The refresh treats a temporary lock timeout like a fatal failure. Use the error-aware loader as the [incoming worker](../app/rendezvous.blood#L244) does. Pause contact-dependent work on temporary contention and test recovery after release.

## P2 · Mail and search

### N09 · Thread search drops some external Message-IDs

[Reference validation](../mail/metadata.blood#L25) · [Header parsing](../mail/parsed.blood#L244) · [Thread filter](../agent/search.blood#L127)

Submit `References: <topic=abc@example.net> <parent@example.net>` via SMTP. Raw mail retained both IDs. HTTP detail listed only the second, an encoded thread search for the first returned zero, and using the first as `inReplyTo` returned 422. The local-part character check excludes `=`. Separate external mail syntax from local storage ID rules. Test both ancestors through SMTP, detail, search and HTTP reply.

### N10 · One accepted message can prevent an inbox reindex

[Cache size](../storage/search.blood#L46) · [Serialization](../storage/search.blood#L80) · [Rebuild](../storage/search.blood#L109)

SMTP accepted a 6,929,453-byte tab-separated message containing 53,300 lines of `id`, 126 tabs and CRLF. Receipt, detail and `q=id` worked. `reindex` exited 1 and search left no cache file for that message. The 12 MiB limit applies after JSON escaping, so a valid message below the 10 MiB input limit can exceed it. Every subsequent search has to parse the original again. Choose a bounded representation that accommodates accepted messages and test a mixed mailbox through rebuild and warm search.

## P3 · Status and client behavior

| ID | Evidence and impact | Recommended regression |
| --- | --- | --- |
| N11 | [Transfer display](../storage/transfers.blood#L146) checks only outgoing leases. Killing both processes after 524,288 verified bytes left the receiver `active` and sender `interrupted`, even after starting the local agent. | Detect abandoned receiver work. Check status and retained bytes before restarting pulls or changing grants. |
| N12 | [Reply metadata](../agent/routes.blood#L63) treats explicit `references: []` like omission. The recipient saw both the ancestor and direct parent and the reply matched the old topic. The [API](../agent/README.md#L79) describes inheritance when omitted. | Preserve field presence and test omitted, empty and populated lists. An empty list should still include the direct parent. |
| N13 | [HTTP reads](../agent/server.blood#L62) leave the 15-second timer running from accept. A valid 160,083-byte submission making progress every half second failed at 15.5 seconds and queued nothing. The [guide](../agent/README.md#L11) only describes stalled connections. | Specify the absolute limit if intentional, or distinguish idle time from total request time. Test slow progress and idle clients separately. |
| N14 | [Queue status](../storage/queue.blood#L91) reports only blocked or unsupported mode. A timeout and a delivery rejection both showed one attempt with an empty reason despite the [troubleshooting advice](../README.md#L56). [Manual](../app/outgoing.blood#L44) and [automatic](../app/rendezvous.blood#L208) delivery lose the cause. | Persist a short failure category or document when the reason is empty. Check status after restart. |

## Archived JavaScript 0.1.2

These issues affect the reference client. The native executable does not use this code. All four were reproduced against compiled modules in an isolated home directory.

| ID | Priority | Reproduction and correction |
| --- | --- | --- |
| J01 | P2 | [Queue timer](https://github.com/lispmeister/quince/blob/71aa3969792f01dcf07d6bd69e377e865af9b167/src/queue/queue.ts#L19) · [Callback](https://github.com/lispmeister/quince/blob/71aa3969792f01dcf07d6bd69e377e865af9b167/src/queue/queue.ts#L158) · [Delivery](https://github.com/lispmeister/quince/blob/71aa3969792f01dcf07d6bd69e377e865af9b167/src/index.ts#L563). Reload a job with a 100 ms delay. After 210 ms it was due but no event fired. With two jobs staggered by 45 ms, removing the first on success left the second due without an event. Schedule on load and after every outcome while excluding in-flight jobs. [Queue tests](https://github.com/lispmeister/quince/blob/71aa3969792f01dcf07d6bd69e377e865af9b167/test/queue.test.ts#L7) exercise copied helpers. Run these regressions on the real class. |
| J02 | P2 | [HTTP framing](https://github.com/lispmeister/quince/blob/71aa3969792f01dcf07d6bd69e377e865af9b167/src/http/server.ts#L129). Split the two bytes of `é` across simulated socket data events for `POST /api/send`. The send callback received `caf��` in place of `café`. Accumulate and slice bytes using Content-Length before decoding UTF-8 once. |
| J03 | P2 | [Inbox metadata](https://github.com/lispmeister/quince/blob/71aa3969792f01dcf07d6bd69e377e865af9b167/src/inbox.ts#L39). A message with only From and To headers and body lines `Subject: meeting` and `X-Quince-Message-Type: review-request` was indexed with those fields. Parse and unfold only the first header block. |
| J04 | P3 | [Gate rules](https://github.com/lispmeister/quince/blob/71aa3969792f01dcf07d6bd69e377e865af9b167/src/gate-rules.ts#L88) · [HTTP reorder](https://github.com/lispmeister/quince/blob/71aa3969792f01dcf07d6bd69e377e865af9b167/src/http/handlers.ts#L614). Reordering two rules as `[A,A,B]` persisted three entries. Validate distinct IDs and preserve the original rule set. Paid mail remains outside the native scope. |

## Test harness and distribution

**T01 · P1 · The archived shell test can stop unrelated processes.** [Cleanup](https://github.com/lispmeister/quince/blob/71aa3969792f01dcf07d6bd69e377e865af9b167/test/run-tests.sh#L59) runs during setup and again through an [exit trap](https://github.com/lispmeister/quince/blob/71aa3969792f01dcf07d6bd69e377e865af9b167/test/run-tests.sh#L1133). It signals every process found on six fixed ports, including native Quince defaults 2525 and 1110, and removes a shared fixed directory. This was established by inspection. Do not run that script on a working machine. Allocate private temporary storage and ephemeral ports and stop only processes created by the run.

**T02 · P3 · The archived mail tests can accept unrelated results.** [Message-ID verification](https://github.com/lispmeister/quince/blob/71aa3969792f01dcf07d6bd69e377e865af9b167/test/run-tests.sh#L862) checks only for any Message-ID on the latest message. [Reply filtering](https://github.com/lispmeister/quince/blob/71aa3969792f01dcf07d6bd69e377e865af9b167/test/run-tests.sh#L904) passes for any count when the subject appears. Check the exact returned ID, parent and expected result count on isolated accounts.

The following are coverage and distribution risks, separate from observed runtime failures.

| Area | Finding | Action |
| --- | --- | --- |
| Concurrent mail | [CI](../.github/workflows/blood.yml#L101) uses 64 MiB by default. [Both assertions](https://github.com/lispmeister/quince/blob/71aa3969792f01dcf07d6bd69e377e865af9b167/interop/app/transfers.py#L164) for arrival before completion run only at 512 MiB or more. At 64 MiB the reverse message was observed at exactly 67,108,864 bytes and the test passed. The [NAT job](../.github/workflows/blood.yml#L113) can skip on unsupported runners. | Require a throttled or large transfer test. The 1 GiB run below exercised both assertions successfully. |
| Integration branch | [Native CI](../.github/workflows/blood.yml#L3) runs on `blood-rewrite` and version tags. Pull requests targeting `master` and pushes there currently select only the [JavaScript workflow](https://github.com/lispmeister/quince/blob/71aa3969792f01dcf07d6bd69e377e865af9b167/.github/workflows/ci.yml#L3). | Include the integration branch in native CI before merging. |
| Local packaging | [Receipts](../release/manifest.sh#L40) record both submodule revisions. [Packaging](../release/package.sh#L25) accepts an unchanged pre-existing mismatch if the build was made that way. [CI](../.github/workflows/blood.yml#L35) checks equality independently. Modified local builds are documented. | For distribution, require clean, matching revisions. All ten matched in this review. |

## Review scope and verification

Six independent agents contributed. Three supplied findings before their reviews stopped early. Three completed separate passes on client workflows, delivery and recovery, and regression coverage and distribution. The coordinating review covered the reference client, build and release scripts, checked findings against source and repeated key cases with disposable accounts. The scope included the native application, ten pinned Blood ports, the retained JavaScript implementation, tests, installation and CI. The port review was partial. Passing tests do not establish exhaustive line coverage.

| Linux x86-64 check | Result |
| --- | --- |
| Blood 0.0.22 | Check, lint and fresh release build passed. Native 279/279 and VM 279/279, with 221 tests in the pinned ports and 58 elsewhere in the workspace. |
| Application | 34 Node integration tests across agent, delivery, application, discovery and service suites passed. Python workflows for SMTP, POP3, queue recovery, transfers, peer policy and directory passed. |
| Interoperability | Compact encoding, crypto compatibility, utilities, mail, storage, Noise, UDX, DHT, relay and isolated Linux NAT suites passed. The NAT test resumed a 256 MiB transfer from relay to direct. |
| Transfer restart | 64 MiB and 1 GiB passed. The 1 GiB run restarted at 359,399,424 verified bytes. Mail arrived at 371,458,048 and 471,859,200 bytes. Final digest matched. Peak child RSS was 28.7 MiB. |
| Reference | Node 26.15.1, TypeScript check and build, then 429/429 tests in 103 suites. The shell harness is separate from `npm test`. |
| Packaging | Matched submodule pins, checked shell syntax and ran the Linux archive install and signed loopback smoke test. |

This was a functional code review. It does not provide independent security certification. macOS ARM64, public networks, the upstream C reference build and the archived shell harness were outside this run. No product files were changed. Evidence is also recorded in the [porting log](../BUGS-FOUND-DURING-PORTING.log).
