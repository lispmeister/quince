# Quince · native peer-to-peer mail

Quince delivers signed mail directly between mutually approved accounts. Use your mail client, the CLI or the authenticated local HTTP API. A single native Blood executable runs the mailbox, peer service and resumable attachment transfers on Linux x86-64 and macOS ARM64.

**Experimental software.** Use disposable identities and test data pending independent security review. Anyone who can read the account directory can read your mail and private keys. Use a fresh directory for each native account. Legacy Quince accounts, peers and Hyperdrive links are incompatible.

## Quick start

Install a [tested native archive](release/README.md) from the repository root with its adjacent `.sha256` file. Choose the filename for your platform.

```sh
./install.sh /path/to/quince-linux-x86_64.tar.gz
export PATH="$HOME/.local/bin:$PATH"
quince --help
```

To build from source instead, install Blood, update to its latest stable release and use the pinned submodules. Check for toolchain updates daily during development.

```sh
git submodule update --init --recursive
blood update
blood --version
blood build quince.main --release -o ./quince
export PATH="$PWD:$PATH"
```

Start with a local-only mailbox. The [example configuration](config.example.json) uses the username `alice`. `init` prints the public key you can share.

```sh
quince ./alice init
quince ./alice configure config.example.json
quince ./alice run
```

From another terminal, get the private client password with `quince ./alice token`. Keep it out of logs. All local client connections use plaintext on `127.0.0.1`. Never forward these ports.

| Client | Default port | How to connect |
| --- | ---: | --- |
| [SMTP](agent/README.md#smtp-submission) | 2525 | AUTH PLAIN or LOGIN with the configured username and token. Submit one recipient per transaction. |
| [POP3](agent/README.md#pop3) | 1110 | USER and PASS with the same credentials. QUIT commits deletions. |
| [HTTP and SSE](agent/README.md#http-and-server-sent-events) | 8080 | Send `Authorization: Bearer TOKEN`. Read `/api/identity` for the address. |

### Send to a second account

1. Stop `run` before changing configuration. Follow the [two-account private bootstrap example](app/README.md#host-a-private-bootstrap-node) to configure both peers and a seed on loopback. A default account has no route. Public DHT announcements require explicit opt-in and expose your key and UDP mapping.
2. Exchange and confirm the full public keys. Each person grants the other key with `quince ROOT allow KEY`. An alias, seed, relay or directory entry grants no mailbox access. To add a third person, follow [signed introductions](docs/native-peers.md#introduce-two-people).
3. After the example starts both services, use the commands below in the same shell. Wait for delivery before reading Bob's inbox. The example sets `bob` to his public key.

```sh
quince ./alice peers alias review "$bob"
quince ./alice enqueue review "Question" "Can you check the report?"
quince ./alice queue --all
quince ./bob search 'subject=Question'
```

Use the result's bare `id` in `quince ./bob read ID` for exact signed MIME. Local SMTP `250` and HTTP `202` confirm durable queuing. Inspect `queue status ID` for delivery. If delivery fails, check both keys, the route and the stored reason. Retry with `queue retry ID` or cancel unsent work with `queue cancel ID`.

## File transfer

Put a regular file directly inside Alice's private `media` directory. With both services still running, send a separate resumable attachment.

```sh
cp report.pdf ./alice/media/report.pdf
quince ./alice enqueue review "Review" "See the report" --file report.pdf
quince ./bob transfers --all
```

Bob can read the message while the file is in progress. Restarting `run` revalidates the partial file and requests missing chunks. Use the reported path once the state is `complete`. For `blocked` or `failed`, correct the cause before `quince ./bob transfers resume TRANSFER_ID`. Mail and transfer IDs differ.

The [file guide](docs/native-files.md) covers SMTP grants, HTTP selection, size limits, cancellation and recovery. Inline MIME remains available with `--inline report.pdf`. A quoted `quince:/media/report.pdf` never authorizes a file read.

## Agent use case PR review swarm

With Alice and Bob running, configure each sender's alias for the other. POST the following to Alice's `/api/send` with her token. Use the HTTP ports printed by each service.

```json
{"to":"bob","subject":"Review PR #42","body":"Please check retries.","contentType":"text/plain","messageType":"review-request"}
```

Bob finds the request with `quince ./bob search 'type=review-request&subject=PR+%2342'`. Check the authenticated sender key and signed body. Outer headers are organizational metadata. Copy the full bracketed `messageId` into `inReplyTo` and POST the reply to Bob's `/api/send` with his token.

```json
{"to":"alice","subject":"Re: Review PR #42","body":"Retry after reconnect.","messageType":"review-response","inReplyTo":"<abc123@quincemail.com>"}
```

Search each inbox with `thread` set to the URL-encoded original Message-ID. Each user sees the received part of the thread. See [query syntax and index recovery](agent/README.md#inbox-search), [event replay](agent/README.md#event-replay) and the [two-account test](interop/agent/search.mjs).

## Administration and development

- [Account configuration, backups and routing](app/README.md) and [persistent storage](storage/README.md)
- [Peer grants, revocation, presence, introductions and optional directory](docs/native-peers.md)
- [Plan 002](QUINCE-BLOOD-PLAN-002.md), [acceptance report and checksums](docs/native-acceptance.md), [verification workflow](.github/workflows/blood.yml), [release checks](release/README.md) and [porting defects](BUGS-FOUND-DURING-PORTING.log)
- [MIT license](LICENSE)

## Original JavaScript application

The [archived JavaScript guide](README-JAVASCRIPT.md) and [earlier comparison](BLOOD-README-COMPARISON.md) describe the reference implementation and the pre-Plan 002 baseline. Paid email stays on the backlog. OpenClaw is outside the native product. Grok Bot is a proposed future integration.
