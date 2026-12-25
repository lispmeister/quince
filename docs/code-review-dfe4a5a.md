# Quince code review at dfe4a5a

Reviewed 25 December 2026 on `blood-rewrite` under [qui-vdh6](../.tickets/qui-vdh6.md). Source locations refer to [dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea](https://github.com/lispmeister/quince/tree/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea) and its ten pinned dependency revisions. Finding identifiers belong to this review. The [previous review](code-review-71aa396.md) covers an earlier revision.

## Resolution on blood-rewrite

The branch addresses the 12 native findings and the Linux installation risk. Removing the JavaScript client, npm workflow and OpenClaw installer retires the other 20 findings. The [porting log](../BUGS-FOUND-DURING-PORTING.log) preserves the reproductions and dispositions.

| Findings | Change and tracking |
| --- | --- |
| D01, D02 and compatibility | [Ignored example accounts, explicit logins and a startup check before installation](../.tickets/qui-g9g6.md) |
| B01 | [Recover copied publication checkpoints](../.tickets/qui-x13m.md) |
| B02 | [Persist and acknowledge recipient cancellation](../.tickets/qui-81ha.md) |
| B03–B05 | [Recheck directory grants and retry busy accounts](../.tickets/qui-97kc.md) |
| B06, B09 | [Index every reply parent and preserve the submitted body type](../.tickets/qui-6lrc.md) |
| B07, B08 | [Filter revocations and publish alias and delegation changes](../.tickets/qui-9p8m.md) |
| B10 | [Distinguish a missing route from a refusal](../.tickets/qui-xhvp.md) with [HyperDHT 3a22171](https://github.com/lispmeister/hyperdht/commit/3a22171e1291457ead663670cd4e5656c4ae3f9d) |
| T01–T03, J01–J15, G01–G02 | [Retire obsolete implementations](../.tickets/qui-st0v.md) and [compile application tests with Blood](../.tickets/qui-d2sd.md) |

Use the [current test guide](../e2e/README.md) to reproduce the native checks. A [cross-network test](../.tickets/qui-ojii.md) at `4b07d0b` verified direct signed mail and a reply between a local host and an exe.dev VM using public HyperDHT. Neither account had a fallback relay configured. In the [earlier test](../.tickets/qui-mlrs.md), direct UDP between hosts sharing one public IP timed out after negotiation. A same-machine test succeeded with a pinned blind relay.

The tests below and the original release recommendation refer to the reviewed revision.

## Original release recommendation

**Keep the native build experimental.** Start by moving example accounts outside the checkout and isolating the media tests. For the native product, prioritize recovery of interrupted publications, release of abandoned sender snapshots and keeping services alive under temporary storage contention. Ordinary signed mail, transfer restart and relay fallback passed their existing tests.

**Avoid direct `npm test` with a personal home directory until T01 is fixed.** The archived media suite deleted pre-existing test files in a disposable home. The shell harness sets its own HOME. Avoid the obsolete `skill/install.sh` installer. The native installer is at the repository root.

| Area | P1 high | P2 medium | P3 low | Total |
| --- | ---: | ---: | ---: | ---: |
| Native setup guides | 1 | 0 | 1 | 2 |
| Native runtime and Blood ports | 0 | 7 | 3 | 10 |
| Tests and archived installer | 2 | 1 | 0 | 3 |
| Archived JavaScript client | 4 | 9 | 2 | 15 |
| Deferred gate code | 0 | 0 | 2 | 2 |
| **All findings** | **7** | **17** | **8** | **32** |

P1 covers loss, unintended delivery, private files entering version control or a broken installation. P2 means a failed workflow or material coverage gap. P3 covers incorrect status, metadata and narrower edge cases. Of the seven P1 findings, one concerns native setup instructions, two concern developer tools and four concern the archived client. The ten native runtime findings include a lifecycle gap, B02. A separate Linux compatibility risk appears below the findings.

## High-priority findings

### D01 · P1 · The quick start puts private account files in Git’s working tree

[README.md L30](../README.md#L30) · [app/README.md L125](../app/README.md#L125) · [.gitignore L41](../.gitignore#L41)

In a fresh clone, follow `init`, `configure` and `token` from the repository root. `git add -n --all -- alice` proposed `alice/id`, `alice/agent_token`, `alice/id_pub` and the configuration. The Bob and rendezvous examples use the same unignored layout. A routine commit can include a private identity or mail. This was a dry run with disposable data.

Use an account root outside the checkout throughout the guides, or an explicitly ignored path. Test the example with `git status --porcelain --untracked-files=all`.

### T01 · P1 · Direct media tests delete existing files

[test/media.test.ts L37](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/test/media.test.ts#L37) · [test/media.test.ts L155](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/test/media.test.ts#L155) · [test/media.test.ts L241](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/test/media.test.ts#L241) · [test/run-tests.sh L70](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/test/run-tests.sh#L70)

In a disposable home, place sentinels at `~/.quince/media/__test_validate.txt` and inside `~/.quince/media/__test_dedup/`. Run the media test directly. All 21 tests passed while deleting both sentinels. Direct `npm test` includes this suite. The shell harness already isolates HOME.

Use a unique temporary account per test and clean only that account. Until fixed, give direct runs a disposable HOME.

### T02 · P1 · The obsolete installer can destroy a working installation

[skill/install.sh L29](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/skill/install.sh#L29) · [skill/install.sh L42](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/skill/install.sh#L42) · [skill/install.sh L48](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/skill/install.sh#L48)

The archived OpenClaw script removes the shared `/tmp/quince-install` directory, deletes the installed JS tree and switches the command before npm succeeds. In an isolated mount and home with a local fixture archive and a failing npm stub, exit 66 left the original files gone and the native command replaced by a symlink to an incomplete install. The root `install.sh` is a separate program.

Retire the obsolete installer, or stage it privately and change the command only after a successful installation test.

### J01 · P1 · An attachment link opens an older file

[src/media.ts L88](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/media.ts#L88) · [src/index.ts L780](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/index.ts#L780)

With the sender’s old `a.pdf` already present, send `quince:/media/a` followed by `quince:/media/a.pdf` in one mail. Two real daemons saved the new PDF as `a-1.pdf`, but the second transformed link pointed to the old `a.pdf`. The first replacement consumed the prefix of the longer URI.

Resolve complete URI tokens once and attach the resulting paths to a separate display view. Check the bytes opened by each link.

### J02 · P1 · Restart loses mail awaiting file delivery

[src/index.ts L602](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/index.ts#L602) · [src/transfer/manager.ts L76](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/transfer/manager.ts#L76) · [src/transfer/manager.ts L103](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/transfer/manager.ts#L103) · [src/transfer/manager.ts L375](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/transfer/manager.ts#L375)

Start the transfer manager, add a pending message with a file reference, stop it and start again in the same home. The pending MIME is gone. The transport already acknowledged it, so it can disappear from both the sender’s retry queue and the receiver’s inbox. This confirms a restart consequence of the early acknowledgement previously logged under `qui-aw9d`.

Persist the original mail and the pending work before acknowledgement. Recover both across restart and keep the message readable during transfer.

### J03 · P1 · Cleared queue jobs can still be dispatched

[src/index.ts L260](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/index.ts#L260) · [src/index.ts L652](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/index.ts#L652) · [src/queue/queue.ts L190](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/queue/queue.ts#L190)

Leave a live queue loaded and run `queue clear` from a second process. It reported one cleared job. The live instance still dispatched it on `triggerRetryForRecipient`, and marking the retry recreated its file. A user can send mail after believing it was cancelled.

Make the running daemon own cancellation or reconcile against durable state before dispatch and retry. Race clear against reconnect in a two-process test.

### J04 · P1 · An introduction can silently replace a saved address

[src/index.ts L463](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/index.ts#L463) · [src/index.ts L697](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/index.ts#L697) · [src/index.ts L1001](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/index.ts#L1001) · [src/config.ts L265](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/config.ts#L265)

Save alias `bob` for key A, then accept an introduction using `bob` for key B. Direct `add-peer` rejects the collision, but `accept-introduction` overwrote A. The HTTP and delegated paths call the same unconditional update. Future messages addressed to the alias can go to the wrong person.

Keep both keys visible during conflict resolution. Require explicit replacement before changing the binding in any acceptance path.

## Native runtime and Blood ports · P2 and P3

### B01 · P2 · A copied, interrupted publication cannot be restored

[storage/transfers_restore.blood L47](../storage/transfers_restore.blood#L47) · [storage/transfers_publish.blood L34](../storage/transfers_publish.blood#L34) · [storage/transfers.blood L363](../storage/transfers.blood#L363)

A synthetic crash fixture reconstructed the window after linking a verified 256 KiB file and unlinking `.part`, before saving the final checkpoint. The original account reconciled the target to `complete`. After a mode-preserving copy changed its inode, `transfers restore` returned success with all counts zero. Resume and cancel each exited 1. The bytes remained on disk with an interrupted record and no download path.

Reconcile pending publication targets during restore using the signed size and digest. Report any ambiguous or invalid targets. Exercise all three documented publication windows on copied accounts.

### B02 · P2 · Receiver cancellation leaves a sender reservation indefinitely

[storage/transfers.blood L347](../storage/transfers.blood#L347) · [app/file_service.blood L3](../app/file_service.blood#L3) · [storage/transfers.blood L241](../storage/transfers.blood#L241)

Cancel a delivered 256 KiB offer at the recipient before fetching. Restart both accounts on a private seed and exchange further mail both ways. The recipient stayed cancelled. The sender stayed pending with `.part` and `.hashes` charged to quota. Cancelling removes the recipient from scheduled work, so it never reports that decision. Delivered snapshots have no expiry. This is a lifecycle gap distinct from the fixed sender cancellation path.

Until resolved, cancel separately at the sender to reclaim the snapshot. Define a durable receiver cancellation notification or an explicit retention policy and test it across offline periods.

### B03 · P2 · The first directory request after a grant can fail

[app/directory.blood L19](../app/directory.blood#L19) · [app/directory.blood L27](../app/directory.blood#L27) · [interop/app/directory.py L22](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/app/directory.py#L22)

Start `directory-serve` on loopback with an empty contact list. After readiness, grant the configured client and immediately publish `john`. The first request exited 1 and the identical second request exited 0. The listener captures contacts before its one-second wait. The existing fixture grants before starting the service.

Look up the current grant at acceptance as the other listeners do. Test a grant while the listener is idle.

### B04 · P2 · A busy account stops the private directory

[app/directory.blood L19](../app/directory.blood#L19) · [storage/contacts.blood L9](../storage/contacts.blood#L9) · [storage/files.blood L59](../storage/files.blood#L59)

Hold an exclusive advisory lock on the directory account root for 3.9 seconds during idle service. The process exited 1. The optional contact loader discards the temporary lock error, so publishing and lookup remain unavailable until restart.

Use the error-aware loader and retry temporary contention before serving another request. Verify the same process responds after release.

### B05 · P2 · The manual mail worker exits on temporary lock contention

[app/outgoing.blood L110](../app/outgoing.blood#L110) · [storage/contacts.blood L34](../storage/contacts.blood#L34)

Start an idle `worker` with mutual grants and a waiting recipient. Lock the sender’s account directory for 3.9 seconds. The worker exited 1 even though the peer was still allowed. Mail queued afterwards stayed unsent. The boolean permission check exits before the scheduler can retry the lock error.

Distinguish a busy account from revocation. Pause delivery and recheck permission after the lock clears.

### B06 · P2 · SMTP mail disappears from parent and thread searches

[mail/parsed.blood L361](../mail/parsed.blood#L361) · [agent/search.blood L126](../agent/search.blood#L126) · [agent/routes.blood L84](../agent/routes.blood#L84)

Submit four messages with no References. Use `In-Reply-To` with a single ID, that ID plus a comment, two IDs, and those same two IDs folded across lines. All four arrived. Exact `thread` and `in-reply-to` queries for the common ID returned only the first. The parser extracts individual IDs for References but treats the parent header as one string. Inherited reply chains also lose these parents.

Parse and match the individual parent IDs, keep the raw header, and test reply inheritance and warm-cache searches.

### B07 · P2 · Clients cannot subscribe to documented revocation events

[docs/native-peers.md L97](../docs/native-peers.md#L97) · [agent/http.blood L81](../agent/http.blood#L81) · [agent/presence.blood L35](../agent/presence.blood#L35)

Authenticated requests for `events?types=peer.revoked` and the documented three-type peer subscription both returned HTTP 400. The unfiltered stream emitted `peer.revoked` when the test contact was removed. The filter omits that event name.

Accept the emitted type and exercise both filtered live delivery and replay. Until then, subscribe without a filter.

### B08 · P3 · Alias and delegation changes emit no peer update

[agent/README.md L165](../agent/README.md#L165) · [agent/presence.blood L25](../agent/presence.blood#L25)

Subscribe without filters with a peer already allowed. Add an alias and enable delegation, waiting longer than the one-second polling interval after each change. Both appeared in peer details. The first event arrived only on subsequent revocation. The comparison tracks presence alone.

Include alias and delegation changes in the peer comparison or narrow the API contract and document when to refresh.

### B09 · P3 · Attachment wrappers hide the submitted body type

[mail/parsed.blood L343](../mail/parsed.blood#L343) · [mail/parsed.blood L379](../mail/parsed.blood#L379)

POST a body of `{}` with `contentType` set to `application/octet-stream`. The inbox returned that type for the plain control. With either an inline attachment or a separate file, the detail endpoint reported the generated multipart wrapper. The original MIME still retained the submitted type. Primary type extraction depends on searchability.

Record the primary body type separately from the decision to index its text. Test both attachment modes.

### B10 · P3 · An offline recipient is reported as rejecting delivery

[deps/hyperdht/negotiated.blood L70](https://github.com/lispmeister/hyperdht/blob/1072afff6dcf84906839b7ffadd1088703f3b1c1/negotiated.blood#L70) · [app/rendezvous.blood L210](../app/rendezvous.blood#L210) · [storage/queue.blood L41](../storage/queue.blood#L41)

On a private seed, allow both accounts and start only the sender. The first queued attempt reported `connection rejected` even though the recipient had never registered. Starting it and retrying delivered the message. An empty route search maps to the same result as a refusal.

Give missing routes a distinct reason. Preserve the existing treatment of a genuine rejection.

## Archived JavaScript client · P2 and P3

### J05 · P2 · Binary HTTP downloads return changed bytes

[src/http/handlers.ts L409](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/http/handlers.ts#L409) · [src/http/parser.ts L68](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/http/parser.ts#L68) · [src/http/server.ts L180](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/http/server.ts#L180)

Fetch a file beginning with the eight PNG signature bytes `89504e470d0a1a0a`. HTTP reported length 8 but returned `c289504e470d0a1a`. The handler makes a Latin-1 string, and the socket writes it as UTF-8 while retaining the original length.

Write the raw buffer after the headers. Test binary values through the actual HTTP socket.

### J06 · P2 · Missing files can be reported complete

[src/transfer/manager.ts L169](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/transfer/manager.ts#L169) · [src/transfer/manager.ts L244](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/transfer/manager.ts#L244) · [src/transfer/manager.ts L280](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/transfer/manager.ts#L280)

Send a reference to `quince:/media/missing.bin` through the HTTP API between isolated daemons. Both transfer records reported complete with zero files and the delivered link was unusable. Missing paths are skipped and an empty collection leaves `allOk` true.

Compare the offer with the entire requested list. Report missing items and withhold a completion result for an incomplete offer.

### J07 · P2 · The stored message disagrees with its verification flag

[src/index.ts L596](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/index.ts#L596) · [src/index.ts L780](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/index.ts#L780) · [src/media.ts L82](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/media.ts#L82)

Receive a signed message with a file reference and allow the transfer to complete. The JavaScript client rewrote the original MIME with local paths, then stored it with the original `signatureValid` value of true. The same client’s verification of the stored bytes returned false.

Preserve the exact received MIME and use separate display metadata for local paths. Verify the raw inbox copy after successful delivery.

### J08 · P2 · SMTP corrupts UTF-8 split between reads

[src/smtp/server.ts L72](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/smtp/server.ts#L72)

Split `café` between the two UTF-8 bytes of the last letter in separate socket data callbacks. The server returned 250 and passed `caf��` to the delivery callback. Each chunk is decoded independently.

Use streaming UTF-8 decoding or assemble each line as bytes. Split every multibyte character across input buffers in the regression.

### J09 · P2 · A line of message text can end an SMTP session

[src/smtp/server.ts L85](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/smtp/server.ts#L85) · [src/smtp/session.ts L177](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/smtp/session.ts#L177)

Include `QUIT now` on its own line inside DATA. The socket closed before the terminator, the last reply was 354 and there was no submission callback. The outer loop parses the same text again as a command.

Let the SMTP state machine signal connection closure. Test a literal QUIT body line and a subsequent transaction.

### J10 · P2 · A missing POP3 message number raises an exception

[src/pop3/session.ts L125](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/pop3/session.ts#L125) · [src/pop3/session.ts L227](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/pop3/session.ts#L227) · [src/pop3/server.ts L80](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/pop3/server.ts#L80)

After login, `RETR` with no number produced a TypeError reading `deleted`. `parseInt` returns NaN, which passes both range comparisons, and the server does not handle this exception. The session failure is confirmed. A full daemon exit was not tested.

Validate a positive decimal index before accessing the slot. Return a protocol error and keep the session usable.

### J11 · P2 · One damaged queue record hides later valid jobs

[src/queue/queue.ts L44](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/queue/queue.ts#L44)

Place truncated `000.json` before valid `review.json` in an isolated queue. Restarting loaded zero jobs. A single catch encloses the whole scan, so intact messages later in enumeration never reach the retry scheduler.

Report the damaged entry and continue loading other jobs. Test damage before and between valid jobs.

### J12 · P2 · Redelivery creates duplicates and deleting one hides both

[src/inbox.ts L83](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/inbox.ts#L83) · [src/inbox.ts L115](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/inbox.ts#L115) · [src/inbox.ts L144](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/inbox.ts#L144)

Store the same sender, ID and MIME twice 20 ms apart. Listing returned two rows. Deleting the second left zero rows and one orphaned `.eml`. Insert always appends and removal filters every row with that ID.

Make identical replays idempotent and distinguish conflicting deliveries. Reconcile already duplicated indexes and files.

### J13 · P2 · Accepted aliases do not round-trip through mail addresses

[src/config.ts L36](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/config.ts#L36) · [src/config.ts L265](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/config.ts#L265) · [src/identity.ts L146](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/identity.ts#L146) · [src/index.ts L390](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/index.ts#L390)

Add `Bob` and resolve the printed address. The parser lowercases the alias to `bob` but the saved name preserves case, so lookup misses and can fall through to the directory. An accepted dotted alias fails address parsing altogether.

Make validation, storage and parsing agree. Test the exact emitted address and handle existing case collisions explicitly.

### J14 · P3 · Body text suppresses Message-ID generation

[src/index.ts L879](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/index.ts#L879)

Send SMTP mail without a Message-ID header and with `Message-ID: <body@example.net>` as a line in the body. The delivered message lacked an actual Message-ID because the header check scans the whole message.

Check only the header block and verify the submitted body is preserved.

### J15 · P3 · The config validator skips the POP3 port

[src/config.ts L71](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/config.ts#L71) · [src/config.ts L165](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/config.ts#L165) · [src/config.ts L224](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/config.ts#L224)

`validateConfig({pop3Port:66000})` returned no errors. The POP3 range check runs only while recovering from other invalid fields. With that field alone, the invalid value reaches startup.

Validate all listener ports consistently and test a standalone invalid POP3 value.

## Native setup guides · P3

### D02 · P3 · The second setup example changes Alice’s mail login

[README.md L35](../README.md#L35) · [app/README.md L133](../app/README.md#L133) · [app/settings.blood L13](../app/settings.blood#L13)

Follow the first example, then apply the two-account configuration. `config` now shows username `user` instead of `alice`. All three client ports change from fixed values to dynamic assignments. The previously configured mail client cannot reconnect with its existing settings.

Preserve the username in the example and show where to read the new ports.

## Tests and archived installer · P2

### T03 · P2 · Passing tests exercise copies of the JavaScript implementation

[test/init.test.ts L56](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/test/init.test.ts#L56) · [test/init.test.ts L122](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/test/init.test.ts#L122) · [src/index.ts L119](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/index.ts#L119) · [test/media.test.ts L7](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/test/media.test.ts#L7) · [src/media.ts L82](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/media.ts#L82)

The local init helper writes and asserts a config with `username` set to `user`. Fresh `node dist/index.js init` wrote `{}` and uses a runtime fallback. The media suite also implements its own parsing, rewriting and filename helpers. Green tests can miss changes to the code users run.

Exercise production exports and the built CLI in temporary homes. Add a case with overlapping filenames.

## Deferred gate code · P3

### G01 · P3 · The gate reads header values out of the body

[src/gate.ts L45](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/gate.ts#L45) · [src/gate.ts L88](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/gate.ts#L88)

Store a gate message with no Subject header and a `Subject:` body line. The line appeared as gate metadata. The header matcher scans beyond the separator.

Use the same bounded header parser as the inbox. Keep this with the deferred gate work.

### G02 · P3 · Accepting the same gate message repeats side effects

[src/http/handlers.ts L249](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/http/handlers.ts#L249) · [src/gate.ts L154](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/gate.ts#L154)

Accept one gate entry twice. Both calls returned 200 and created duplicate inbox rows and whitelist rules. The handler applies the side effects without checking the existing decision.

Make the transition from pending idempotent and test retries. This affects the archived gate only.

## Separate compatibility risk

**Linux startup requirements are missing from the installation checks.** The [platform selection](../install.sh#L7) and [binary classification](../release/manifest.sh#L57) check architecture. The [installer](../install.sh#L54) verifies checksums and replaces the current executable without a startup check. The reviewed Linux CI artifact requests `/lib64/ld-linux-x86-64.so.2`, `GLIBC_2.34` and `GLIBC_ABI_DT_RELR` according to `readelf -l` and `readelf -V`. A host lacking that loader or those ABI versions can pass the installation checks. Document the runtime requirements and run a staged `--help` check before replacement. The current Linux host ran the package successfully. No incompatible host was available for execution.

## Verification and limits

Four independent reviewers completed passes on native client and storage behavior, networking and pinned ports, the archived JavaScript client, and release engineering. The coordinating reviewer checked source paths, repeated selected reproductions and ran the suites below. The review covered the repository and integration boundaries, with targeted inspection of the ten ports. It does not certify every code path or provide an independent security audit.

| Linux x86-64 verification | Result |
| --- | --- |
| Clean checkout and release | All ten gitlinks matched. Blood 0.0.22 passed 283/283 VM and 283/283 native tests, check and lint. The fresh executable hash matched the local build receipt. |
| Application | 36 Node integration cases across application, discovery, supervision, agent and delivery, plus five peer storage cases. Python workflows covered SMTP, POP3, queue controls, stage recovery, peer policy, private directory, search and file recovery. All passed. |
| Interoperability | Compact Encoding, utility, cryptographic interoperability, Noise, UDX, DHT, relay, mail and store suites passed, including 116 storage checks and 238 QFILE store calls. |
| Transfer restart | 1 GiB restarted at 358,875,136 verified bytes. Mail arrived at 364,118,016 and 468,713,472 bytes. The final digest matched. Elapsed time was 38.35 seconds with 28.5 MiB peak child RSS. |
| Isolated NAT | All scenarios passed. A 256 MiB transfer resumed from relay to direct at 73,924,608 bytes with concurrent mail. |
| JavaScript 0.1.2 | Node 26.15.1, TypeScript build, 444/444 tests in 103 suites and 37/37 shell checks passed using temporary homes. The two media sentinels were deleted even with 21/21 media tests passing. |
| Distribution | Pin mismatch rejection, packaging and Linux installation smoke passed. Both previously built [CI archives](https://github.com/lispmeister/quince/actions/runs/51668940172) matched the reviewed revision, their sidecars and all 35 contained file checksums each. |

The tests used disposable accounts and isolated networking. The backup finding uses a reconstructed checkpoint. The obsolete installer test used a fixture archive and simulated dependency failure. This review did not execute on macOS, use public peer networks, publish a release or change product code. The [porting log](../BUGS-FOUND-DURING-PORTING.log) records the findings under `qui-vdh6`.
