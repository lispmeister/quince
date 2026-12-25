# What changes for a Quince user on the Blood branch

> **Historical baseline for Plan 001.** [Plan 002](QUINCE-BLOOD-PLAN-002.md) adds resumable attachments, typed mail, search, contact management and introductions. Use the [current guide](README.md) for the native application.

24 December 2026 · [Reviewed build `4d2cfaf`](https://github.com/lispmeister/quince/tree/4d2cfaf) · [Evaluation ticket](.tickets/qui-ocnr.md)

**Two native accounts can exchange signed, encrypted mail through a localhost HTTP API. Existing JavaScript peers, mailboxes and agent scripts require a migration plan.** The [top of the README](README.md) describes the native build. Its [original application section](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/README-JAVASCRIPT.md) describes a broader product. This comparison uses that section as the user expectation.

The [Blood plan](QUINCE-BLOOD-PLAN-001.md#2-revised-component-decisions) explicitly omitted Hyperswarm initially and removed Hyperdrive. Those decisions affect both interoperability and file transfer. The [milestone criteria](BLOOD-HANDOVER.md#milestone-criteria-and-decisions) cover native mail and agent access without requiring every JavaScript workflow.

## Can I replace a running JavaScript account?

**Keep the original account intact and use a separate, disposable directory for testing.** There are three independent migration barriers.

| Area | What happens |
|---|---|
| Other people | Native peers exchange [SMTP over an authenticated encrypted stream](mail/README.md). The [JavaScript daemon](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/transport/transport.ts#L107) exchanges newline-delimited JSON starting with `IDENTIFY` over Hyperswarm. Matching keys alone cannot connect those mail protocols. Tests with JavaScript HyperDHT peers and relays exercise shared network components. An unmodified JS Quince account needs a compatible peer or bridge to exchange mail with a native one. |
| Existing data | The original [inbox](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/inbox.ts) uses an index and message files, and its [queue](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/src/queue/queue.ts) uses JSON. The [native store](storage/README.md) uses private per-message records, contact markers and a sent archive. There is no account importer. Similar key filenames do not make the directories interchangeable. Native support for older native records does not import JS mail. |
| Existing automation | The HTTP port, authentication, accepted fields, response semantics, search and available endpoints have changed. The [OpenClaw skill](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/skill/SKILL.md) still uses port 2580, unauthenticated requests and `quince start`. Its install, registration and auto-start flow targets the original application. |

## What works and what changes

| README workflow | Native behavior and consequence |
|---|---|
| [Install and initialize](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/README-JAVASCRIPT.md#quick-start) | Linux x86-64 and macOS ARM64 have [native archives](release/README.md). The executable needs no Node.js runtime. Install the tested archive with its checksum, then run `quince ROOT init`. The installer does not create an account. There is no implicit `~/.quince` account. Initialization prints a key. HTTP identity also returns the username and address. |
| [Start and configure](app/README.md#run-an-account) | Save settings with `quince ROOT configure FILE` and start with `quince ROOT run`. Stop before replacing settings. The old port, bind, hostname and username environment overrides are absent. Local client listeners use IPv4 loopback. The `bind` setting controls network UDP. `agent` alone supplies HTTP and POP3 without SMTP submission or automatic network delivery. |
| [Find a peer](app/README.md#deliver-by-public-key) | A default account stays offline. Delivery by key needs a reachable private bootstrap network or explicit `publicDht` opt-in. A private seed must permit the peers. Direct delivery to a known IPv4 endpoint is also available. A pinned relay can help where direct connections fail. Two keys alone do not configure a route. Public mode exposes the key and UDP mapping to other nodes. |
| [Manage contacts](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/README-JAVASCRIPT.md#peer-discovery--introductions) | Each side runs `allow KEY`. Use `contacts` and `disallow KEY` to inspect and revoke access. An alias in `peers` is a shortcut only. There is no native directory registration, automatic username lookup, HTTP peer management, signed introduction flow or automatic trust of introductions. The external directory is a separate service. |
| [Send and retry](agent/README.md#http-and-server-sent-events) | Authorized JSON submissions return `202` with `queued: true`, `sent: false`, an ID and a Message-ID even for a reachable peer. A configured worker delivers asynchronously and retries offline jobs. A successful storage receipt moves the job to `sent/`. The agent can inspect `GET /api/queue`. The old `queue clear` command is absent. |
| [Read mail](agent/README.md#http-and-server-sent-events) | Listing, pagination, reading, raw MIME and deletion work. Detail `body` contains the complete signed MIME. Summaries omit `receivedAt`, `signatureValid`, type and threading metadata. Invalid signed messages are [rejected before storage](mail/smtp.blood#L158). Mailbox events are available through `GET /api/events`, with replay limited to the last 128 events in that process. |
| [Review a PR with agents](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/README-JAVASCRIPT.md#agent-use-case-pr-review-swarm) | Basic requests and replies arrive. The agents cannot reliably select review requests, assemble threads, publish busy status or introduce a deployment bot using the example. See the tested behavior below. |
| [Transfer a file](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/README-JAVASCRIPT.md#file-transfer) | Use MIME attachments through the CLI, HTTP or SMTP. HTTP accepts base64 data. The signed MIME must fit 10 MiB including encoding and headers, with up to 32 attachments. A `quince:/media/...` URI stays ordinary text. No background Hyperdrive transfer, resume, drive isolation, automatic download, path rewrite, transfer status or media server is available. |
| [Connect a mail client](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/README-JAVASCRIPT.md#appendix-traditional-mail-client-setup) | Use `127.0.0.1`, SMTP 2525 and POP3 1110 by default. Both need the configured username and the private account token as password. SMTP uses AUTH PLAIN or LOGIN and accepts one recipient per transaction. POP3 checks USER/PASS. The example with unauthenticated SMTP and an arbitrary POP3 password fails. Both services are plaintext on loopback. |
| [Gate and presence](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/README-JAVASCRIPT.md#peers--presence) | No paid-email intake, triage, gate rules, status broadcasts, online peer list or capability exchange. Configuration with `trustIntroductions`, `directory` or `gateRules` is rejected. |

## What a successful HTTP response can hide

I ran a private bootstrap node and two disposable native accounts on Linux. I sent mail to an authorized alias, checked the delivered MIME, tried each documented filter against a one-message inbox and tested the method and path combinations in the [HTTP reference](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/README-JAVASCRIPT.md#http-api-reference).

**Six of 23 table entries have a native handler.** They are identity, send, inbox list, item detail, raw message and delete. The other 17 returned `404` with valid credentials. Those comprise three presence and peer operations, four introduction operations, eight gate operations and two transfer or media operations. The separate `POST /api/peers` example also returned `404`. The [native routes](agent/routes.blood) additionally expose queue inspection, and the [HTTP handler](agent/http.blood) supports events.

| Probe | Observed result | Impact |
|---|---|---|
| Request identity without a bearer token | `401` on the native port, which defaults to 8080 | Update the base URL and supply `Authorization: Bearer TOKEN` using the private credential from `quince ROOT token`. HTTP requires a content length for JSON requests. |
| Send with `contentType: text/html`, `messageType: review-request` and `inReplyTo` | `202` and successful delivery. MIME was `text/plain` with neither `X-Quince-Message-Type` nor `In-Reply-To`. | The agent loses the type and reply relationship silently. Local SMTP submission can preserve MIME content type, In-Reply-To and References. |
| Query with deliberately unmatched `from`, `subject`, `q`, `type`, `thread`, `in-reply-to` or a future `after` | Every request returned `200` and the same message. `limit=0` and `offset=1` each returned zero messages. | Only pagination worked. An agent acting on the apparent selection could process unrelated mail. |
| Compare the detail body with the raw download | The bytes matched, including headers and final CRLF. | Parse MIME before treating the value as the user's message text. |

The HTTP results were observed on loopback. The [agent tests](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/agent/verify.mjs) and [service tests](https://github.com/lispmeister/quince/blob/dfe4a5a94ea8913b9a424b0c89845cb8eb8c9cea/interop/app/service.mjs) cover local authentication, mailbox events, retrieval, submission and delivery. The protocol and storage comparison comes from both implementations and the [native usage guide](release/USAGE.md). No existing mailbox, public directory or public DHT was used.

## How much trust does a message carry?

The native service checks the authenticated sender and recipient keys, contact policy and the [signed MIME body](mail/README.md#signature-and-limits). The signature excludes outer headers, including Subject and Message-ID. Put any instruction that needs a signature inside the body. Account files contain plaintext keys and mail. The project still calls for independent security review before using real identities or production mail.

## Recommended priorities

Address silent loss first. Preserve the documented send fields and implement inbox filters, or return an explicit error for unsupported inputs. Then choose a supported migration path for existing accounts and peers, and update the OpenClaw workflow for the native service. Restoring resumable file transfer, presence, introductions or the paid-email gate requires separate product decisions.
