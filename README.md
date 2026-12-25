# Quince · native peer-to-peer mail

Quince delivers signed mail directly between mutually approved accounts. Use your mail client, the CLI or the authenticated local HTTP API. A single native Blood executable runs the mailbox, peer service and resumable attachment transfers on Linux x86-64 and macOS ARM64.

**Experimental software.** Use disposable identities and test data pending independent security review. Anyone who can read the account directory can read your mail and private keys. Use a fresh directory for each native account. Legacy Quince accounts, peers and Hyperdrive links are incompatible.

The [first native alpha](release/ALPHA.md) is in feature freeze. The checkpoint guide describes the test scope, known limitations and how to report a regression without sharing account data.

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

Start with a local-only mailbox in a fresh directory. Git ignores the example account roots under `./.quince/`. Keep any real account and its backups outside the checkout. The [example configuration](config.example.json) uses the username `alice`. `init` prints the public key you can share.

```sh
quince ./.quince/alice init
quince ./.quince/alice configure config.example.json
quince ./.quince/alice run
```

From another terminal, get the private client password with `quince ./.quince/alice token`. Keep it out of logs. All local client connections use plaintext on `127.0.0.1`. Never forward these ports.

| Client | Default port | How to connect |
| --- | ---: | --- |
| [SMTP](agent/README.md#smtp-submission) | 2525 | AUTH PLAIN or LOGIN with the configured username and token. Submit one recipient per transaction. |
| [POP3](agent/README.md#pop3) | 1110 | USER and PASS with the same credentials. QUIT commits deletions. |
| [HTTP and SSE](agent/README.md#http-and-server-sent-events) | 8080 | Send `Authorization: Bearer TOKEN`. Read `/api/identity` for the address. |

### Use public HyperDHT

Quince can discover a recipient by key through the wider HyperDHT network. You do not need to operate a bootstrap node. The default configuration stays offline. Public mode announces the account public key and UDP mapping. See the [public network setup](app/README.md#use-public-hyperdht) and keep the peer whitelist in place.

### Send to a second account on loopback

1. Stop `run` before changing configuration. Follow the [two-account private bootstrap example](app/README.md#host-a-private-bootstrap-node) to configure both peers and a seed on loopback. A default account has no route. Public DHT announcements require explicit opt-in and expose your key and UDP mapping.
2. Exchange and confirm the full public keys. Each person grants the other key with `quince ROOT allow KEY`. An alias, seed, relay or directory entry grants no mailbox access. To add a third person, follow [signed introductions](docs/native-peers.md#introduce-two-people).
3. After the example starts both services, use the commands below in the same shell. Wait for delivery before reading Bob's inbox. The example sets `bob` to his public key.

```sh
quince ./.quince/alice peers alias review "$bob"
quince ./.quince/alice enqueue review "Question" "Can you check the report?"
quince ./.quince/alice queue --all
quince ./.quince/bob search 'subject=Question'
```

Use the result's bare `id` in `quince ./.quince/bob read ID` for exact signed MIME. Local SMTP `250` and HTTP `202` confirm durable queuing. Inspect `queue status ID` for delivery. If delivery fails, check both keys, the route and the stored reason. Retry with `queue retry ID` or cancel unsent work with `queue cancel ID`.

## File transfer

Put a regular file directly inside Alice's private `media` directory. With both services still running, send a separate resumable attachment.

```sh
cp report.pdf ./.quince/alice/media/report.pdf
quince ./.quince/alice enqueue review "Review" "See the report" --file report.pdf
quince ./.quince/bob transfers --all
```

Bob can read the message while the file is in progress. Restarting `run` revalidates the partial file and requests missing chunks. Use the reported path once the state is `complete`. For `blocked` or `failed`, correct the cause before `quince ./.quince/bob transfers resume TRANSFER_ID`. Mail and transfer IDs differ.

The [file guide](docs/native-files.md) covers SMTP grants, HTTP selection, size limits, cancellation and recovery. Inline MIME remains available with `--inline report.pdf`. A quoted `quince:/media/report.pdf` never authorizes a file read.

## Agent use case PR review swarm

With Alice and Bob running, configure each sender's alias for the other. POST the following to Alice's `/api/send` with her token. Use the HTTP ports printed by each service.

```json
{"to":"bob","subject":"Review PR #42","body":"Please check retries.","contentType":"text/plain","messageType":"review-request"}
```

Bob finds the request with `quince ./.quince/bob search 'type=review-request&subject=PR+%2342'`. Check the authenticated sender key and signed body. Outer headers are organizational metadata. Copy the full bracketed `messageId` into `inReplyTo` and POST the reply to Bob's `/api/send` with his token.

```json
{"to":"alice","subject":"Re: Review PR #42","body":"Retry after reconnect.","messageType":"review-response","inReplyTo":"<abc123@quincemail.com>"}
```

Search each inbox with `thread` set to the URL-encoded original Message-ID. Each user sees the received part of the thread. See [query syntax and index recovery](agent/README.md#inbox-search), [event replay](agent/README.md#event-replay) and the [two-account test](e2e/README.md).

## Administration and development

- [Account configuration, backups and routing](app/README.md) and [persistent storage](storage/README.md)
- [Optional blind relay pilot](docs/relay-pilot.md) for networks where direct UDP fails. Public HyperDHT discovery still works without a Quince-operated node.
- [Peer grants, revocation, presence, introductions and optional directory](docs/native-peers.md)
- [Plan 002](QUINCE-BLOOD-PLAN-002.md), [acceptance report and checksums](docs/native-acceptance.md), [integration results](docs/integration-results.md), [verification workflow](.github/workflows/blood.yml), [release checks](release/README.md) and [porting defects](BUGS-FOUND-DURING-PORTING.log)
- [MIT license](LICENSE)

## Development

The [native end-to-end tests](e2e/README.md) compile with Blood and launch the actual Quince binary. The former JavaScript application, npm commands and OpenClaw integration have been retired. Paid email remains on the backlog. Grok Bot is a proposed enhancement.

### Test features on exe.dev

For relay regressions, follow the [router and relay setup guide](REGRESSION-TEST-RELAY-SETUP.md). It covers UDP forwarding, Blood builds for both architectures, the disposable VM, file transfer checks and shutdown.

Use a disposable [exe.dev](https://exe.dev/docs/agent-skill) VM for a clean Linux environment or a peer on another network. Two machines behind the same router can discover each other on HyperDHT yet fail to connect directly.

From an authorized Linux x86-64 host, [build both Blood binaries](e2e/README.md) and run `ssh exe.dev new --no-email`. Set `vm` to the new VM's short name, without `.exe.xyz`. Keep this terminal open for cleanup. Check the VM's C library before transferring the executables. If the build requires a newer glibc, build on a matching Linux distribution or link against a compatible sysroot. Leave the VM's system libc intact.

```sh
vm=REPLACE_WITH_NEW_VM_NAME
host="$vm.exe.xyz"
ssh "$host" 'test "$(uname -sm)" = "Linux x86_64" && getconf GNU_LIBC_VERSION && mkdir -m 700 quince-test'
objdump -T quince quince-e2e | grep -oE 'GLIBC_[0-9.]+' | sort -Vu | tail -1
scp ./quince ./quince-e2e "${host}:quince-test/"
sha256sum quince quince-e2e | ssh "$host" 'cd quince-test && sha256sum -c -'
ssh "$host" 'cd quince-test && ./quince --help >/dev/null && ./quince-e2e ./quince --relay-pool'
ssh "$host" 'cd quince-test && ./quince-e2e ./quince 64'
```

The last command runs the isolated suite with a 64 MiB attachment. For [direct public delivery](e2e/README.md#optional-public-hyperdht-checks), run `ssh "$host" 'cd quince-test && ./quince-e2e ./quince --pair'` and start `./quince-e2e ./quince --pair` in a second local terminal. Paste each disposable **public** key into the opposite prompt. Both sides should report `PASS` after exchanging signed test mail without a fallback relay. Public nodes can observe the test keys and UDP mappings.

For [resumable file delivery](e2e/WAN.md), run the following locally after copying and verifying the binaries. The driver exchanges disposable public keys over SSH and transfers 20 MiB in each direction through Quince. It checks SMTP staging, POP3 retrieval, an interruption, a restart and both receipts. Expect two `PASS` lines. Use exe.dev as a test peer. Hosting a public relay requires fixed inbound UDP ports.

```sh
./quince-e2e ./quince --pair-ssh "$host" 20
```

Even if a test fails, remove the VM you created and confirm the list is empty for that name.

```sh
ssh exe.dev rm "$vm"
ssh exe.dev ls --json "$vm"
```
