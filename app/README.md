# Quince in Blood

Build from the Quince repository root with the latest stable Blood toolchain. The executable runs without Node.js, npm packages, native protocol bindings or a sidecar. The JavaScript and C sources are retained for interoperability tests.

```sh
git submodule update --init --recursive
blood update
blood --version
blood build quince.main --release -o ./quince
```

This branch is experimental. Use disposable identities and test data. The cryptography has no independent production security review. Local account directories contain unencrypted mail and private keys. Keep each directory private, including its backups.

## Exchange a message

The following example uses two independent native processes and loopback UDP. Run from a directory where the new account paths have no symlink components.

```sh
alice=$(./quince ./.quince/demo-alice init)
bob=$(./quince ./.quince/demo-bob init)
./quince ./.quince/demo-alice allow "$bob"
./quince ./.quince/demo-bob allow "$alice"
./quince ./.quince/demo-bob receive 127.0.0.1 41500 &
receiver=$!
./quince ./.quince/demo-alice send "$bob" 127.0.0.1 41500 "First test" "Hello Bob"
wait "$receiver"
./quince ./.quince/demo-bob inbox
./quince ./.quince/demo-bob read "$(./quince ./.quince/demo-bob inbox | head -n 1)"
```

The account root precedes the command. Initialization prints a 64-digit Ed25519 public key. Receive prints its bound UDP port, accepts one transaction and exits. Port zero requests an available port. Use `serve IP PORT` for repeated, sequential connections on a fixed port. A listener rebinds between connections. The 30-second transaction deadline limits idle sessions. Append file paths after the body for MIME attachments. Command-line text may appear in shell history and process listings. Use the local HTTP API to keep message text out of those locations. The entire signed MIME, including base64 expansion, is limited to 10 MiB.

SMTP runs directly over an authenticated HyperDHT Noise IK and SecretStream connection. The sender pins the recipient key. The receiver checks the peer whitelist, SMTP envelope, From and To addresses and the Ed25519 signature on the BLAKE2b hash of the MIME body. The signature matches the JavaScript format. Subject and Message-ID are outside that signature. The old Quince JSON MESSAGE and ACK envelope is incompatible with this peer SMTP protocol.

## Persistence and local agents

| Command after the account root | Effect |
|---|---|
| `contacts`, `allow KEY`, `disallow KEY` | Read or change permitted public keys. Both parties must allow each other. |
| `inbox`, `read ID`, `remove ID` | List IDs, write exact MIME, or delete one stored message. |
| `enqueue KEY SUBJECT BODY [FILE ...]` | Sign mail and persist it for later delivery. |
| `queue` | List pending IDs, including messages waiting to retry. |
| `send KEY IP PORT SUBJECT BODY [FILE ...]` | Persist, then attempt immediate delivery. Exit 75 means the job remains queued for retry. |
| `flush KEY IP PORT` | Attempt currently due jobs for this recipient once. |
| `worker KEY IP PORT` | Poll the queue until stopped or the recipient is removed from the whitelist. Use one worker per destination. |
| `agent HTTP_PORT POP3_PORT` | Run local HTTP, server-sent events and POP3. Both ports may be zero for automatic allocation. |
| `token` | Print the private agent credential. Keep it out of logs. |

The [storage package](../storage/README.md) requires private owner-only directories (0700) and regular files (0600). It refuses inconsistent existing key pairs. The receiver syncs the inbox before SMTP success. Senders move acknowledged jobs into `sent/`. An interrupted transfer may retry. A byte-identical redelivery from the same key is acknowledged without adding another copy while its inbox entry remains. Retries start at one second and double up to five minutes. Restart the worker with the destination route after reboot.

Run `agent` alongside `serve` and the selected workers. The [agent API](../agent/README.md) binds loopback, uses bearer authentication for HTTP and expects POP3 user `user` and the same token. POST /api/send queues a signed message. GET /api/events reports mailbox changes and supports bounded replay. POP3 DELE commits on QUIT.

## Explicit network routes

Direct connections use numeric IPv4 addresses. No public bootstrap network is enabled by default. For a discovery lookup, set `QUINCE_DISCOVER_FROM` to the local IPv4 address and supply the trusted bootstrap endpoint to `send`, `flush` or `worker`. Only the bootstrap host and hosts in the optional comma-separated `QUINCE_DHT_HOSTS` list are eligible for referrals. The receiving peer can run `announced LOCAL_IP PORT SEED_IP SEED_PORT`. It prints the bound port once the trusted seed has verified the signed self announcement. It accepts a single routed connection. Both addresses must be directly reachable and match the endpoints observed by the seed. Repeat the command to register again. A route can remain at the seed until expiry or replacement. The [rendezvous test](../interop/dht/README.md) runs this exchange with an isolated JavaScript seed.

For stable, known NAT mappings set `QUINCE_PUNCH_PORT` to the local bound UDP port on each peer. The receiving peer runs `punch-receive SENDER_KEY OBSERVED_IP OBSERVED_PORT`, using the sender's mapped endpoint. Run `send` with the recipient's mapped endpoint on the other side. The two sides probe simultaneously, then authenticate on the same sockets. Obtain the observed addresses from a trusted rendezvous. The [isolated NAT test](../interop/nat/README.md) demonstrates this path. Random mappings and automatic address sampling are outside this mode.

For [encrypted relay fallback](../interop/relay/README.md), initialize a third account, authorize both peers there, and run `relay IP RESPONDER_PORT INITIATOR_PORT`. It prints the two port numbers. Each endpoint pins the relay with `QUINCE_RELAY_KEY` and sets `QUINCE_RELAY_HOST` and its own `QUINCE_RELAY_PORT`. Share a fresh private `pair-token` result between the peers as `QUINCE_RELAY_TOKEN`. Use a separate token for each pair.

Run `relay-receive SENDER_KEY` at the responder port. The sender uses `send` with the ordinary direct target and its initiator relay settings. A direct connection timeout triggers relay fallback. An authenticated rejection ends the attempt. The relay handles one pair and terminates after stream shutdown or its deadline. This mode requires prior coordination between Blood peers. The live relay test uses JS-compatible control messages with a Blood-specific handoff and inner handshake.

## Verify the build

Install reference dependencies only for development. The CLI tests launch Quince with an empty executable search path.

```sh
npm ci --ignore-scripts --no-audit --no-fund
blood test --engine vm
blood test --engine native
blood check
blood lint
interop/mail/run.sh
node interop/app/verify.mjs ./quince
node interop/app/discover.mjs ./quince
node interop/agent/verify.mjs ./quince
```

On Linux with unprivileged user and network namespaces and nftables, build `nat_peer.main` and pass the peer binary and Quince binary to `interop/nat/run.sh`. See [the workflow](../.github/workflows/blood.yml) for the full verification sequence.

Public keys accept 64 hexadecimal digits, 52 canonical lowercase z-base-32
digits or a `pear://KEY/...` identifier. Use `quince ROOT init-z32` to print
the current account in z-base-32. `init`, contacts, queue destinations and
signed mail addresses continue to use lowercase hex. Invalid encodings and
nonzero padding are rejected before updating contacts.
