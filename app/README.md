# Quince in Blood

Build from the Quince repository root with the latest stable Blood toolchain. Use a fresh private account for each example. The example roots under `./.quince/` are ignored by Git. Keep production credentials and all backups outside the checkout.

```sh
git submodule update --init --recursive
blood update
blood --version
blood build quince.main --release -o ./quince
```

This branch is experimental. Use disposable identities and test data. The cryptography has no independent production security review. Local account directories contain unencrypted mail and private keys. Keep each directory private, including its backups.

Public keys accept 64 hexadecimal digits, 52 canonical lowercase z-base-32
digits or a `pear://KEY/...` identifier. Use `quince ROOT init-z32` to print
the current account in z-base-32. `init`, contacts, queue destinations and
signed mail addresses continue to use lowercase hex. Invalid encodings and
nonzero padding are rejected before updating contacts.

Use `quince --help` for the full command list. See [peer grants, presence and introductions](../docs/native-peers.md) and [sending and recovering a native file](../docs/native-files.md) for worked examples.

## Run an account

Use `configure FILE` or `configure -` (standard input) to save private
settings. This example starts local clients with network delivery disabled.
Use the [sample file](../config.example.json) for the same setup with an
explicit loopback UDP bind. Send SIGINT or SIGTERM and wait for shutdown
before changing settings. Use `quince` in place of `./quince` when the
installed executable is on your PATH.

```sh
./quince ./.quince/alice init
printf '%s\n' '{"username":"alice","smtpPort":2525,"pop3Port":1110,"httpPort":8080}' | ./quince ./.quince/alice configure -
./quince ./.quince/alice config
./quince ./.quince/alice run
```

The service prints a JSON line with the actual local ports. Enter
`./quince ./.quince/alice token` in a private terminal to get the credential for
HTTP, SMTP and POP3. Configure the mail client with host `127.0.0.1`,
username `alice` and that token as its password. Use SMTP AUTH PLAIN or
LOGIN and POP3 USER/PASS. Keep the plaintext client interfaces on loopback.
See [agent commands and limits](../agent/README.md).

### Back up and restore an account

Stop the supervisor and any manual listeners, workers or clients writing
to the account. Wait for them to exit. Copy the entire account directory
to private encrypted storage, preserving file modes. This keeps `id` and
`id_pub` together with `agent_token`, contact decisions, settings, inbox,
queue, sent history, staged grants, file checkpoints and media. Treat the
backup as a copy of the account's signing authority.

Restore into a private directory on a trusted host. Keep account directories
at 0700 and private regular files at 0600 under the service owner. Avoid
symlinks and shared links. Verify both identity files exist **before**
running `init` because a fresh empty directory creates a different key.
Compare the printed public key with your saved value. Before starting
services, run `quince ROOT transfers restore` to [verify copied attachments](../docs/native-files.md#recover-files-from-a-backup)
and restore HTTP downloads. Review restored
permissions, queued recipients and grants before resuming `run`. Only one
copy of a restored identity should be active. A stale backup may contain
previously delivered jobs or revoked contacts.

### Deliver by public key

Both accounts need a reachable HyperDHT rendezvous network. For a private
network, replace the example seed and permitted peer hosts with your
deployment's IPv4 addresses. `bootstrap` lists up to eight seeds. The service
accepts referrals only to seed hosts or `allowedHosts`. Do not put remote
mailbox ports or pairing credentials in this file. The two accounts must
also authorize each other's keys. For example, with Bob's key in `$bob`

```sh
./quince ./.quince/alice allow "$bob"
./quince ./.quince/alice configure - <<JSON
{
  "username": "alice",
  "peers": {"bob": "$bob"},
  "bootstrap": [{"host": "192.0.2.1", "port": 49737}],
  "allowedHosts": ["192.0.2.2", "192.0.2.3"]
}
JSON
./quince ./.quince/alice run
```

After the `registered` line, use another terminal to queue a message.
Addresses such as `user@bob.quincemail.com` also work in local SMTP.

```sh
./quince ./.quince/alice enqueue bob "First message" "Hello Bob"
./quince ./.quince/alice queue
```

Aliases are local shortcuts. They grant no trust. Messages persist through
restarts. The supervised worker retries all authorized destinations. The
listener refreshes signed registrations, handles one peer stream at a time,
reuses its UDP socket and requests withdrawal on shutdown. Each role runs
in the same native binary as a supervised subprocess. Allow up to 55 seconds
for in-flight work to finish. Explicit `send`, `worker` and `flush` require
the automatic delivery worker to be stopped. `enqueue` stays available.
Ctrl+C signals the supervisor, which asks each worker to finish over a
private pipe. If the supervisor dies, its workers keep the account and
delivery locks until they finish their current work. A conflicting restart
or configuration change fails while those locks are held.

| Setting | Default and behavior |
| --- | --- |
| `username`, `peers` | `user` and no aliases. Names are 1–32 ASCII letters, digits, dots, underscores or hyphens. No leading, trailing or consecutive dots. |
| `smtpPort`, `pop3Port`, `httpPort` | 2525, 1110, 8080. Use zero for an ephemeral port. |
| `bind`, `udpPort` | IPv4 `0.0.0.0` and an ephemeral UDP listener. Outgoing lookups bind their own ephemeral sockets. |
| `bootstrap`, `allowedHosts` | Both empty. No connection to the public network by default. |
| `publicDht` | `false`. Explicitly enabling this announces the account on the public DHT and exposes its public key and UDP mapping to other nodes. Public mode rejects private and reserved DHT destinations and uses HyperDHT 6.29.0's seed addresses if `bootstrap` is empty. |
| `directory` | Absent. Optional `publicKey`, IPv4 `host` and `port` for explicit directory commands. Lookup never grants permission. |
| `relay` | Absent. A trusted fallback can be configured as described below. |

### Use public HyperDHT

Use this configuration on each host to discover peers on the public network.
Quince uses the upstream HyperDHT bootstrap endpoints when `bootstrap` is
empty. No Quince-operated node is required. Stop `run` before updating the
configuration. Preserve any nondefault settings you still need, including
the username. This example uses Alice's account.

```sh
./quince ./.quince/alice configure - <<'JSON'
{"username":"alice","publicDht":true,"bind":"0.0.0.0","bootstrap":[]}
JSON
./quince ./.quince/alice run
```

This binds UDP on all IPv4 interfaces. Local mail and HTTP ports stay on
loopback. Anyone observing the network can learn the public key and UDP
mapping. Verify each contact's key and use `allow` on both accounts.
Private and reserved bootstrap addresses and referrals are rejected.
Do not set `allowedHosts` in this mode. A `registered` line confirms a
registration, and `queue status ID` confirms individual delivery. On
shutdown the service requests withdrawal. Entries may remain until expiry.

If direct UDP fails, both accounts can configure a trusted [blind relay](#automatic-relay-fallback).
For testing two accounts on one machine, a locally configured relay may use
`127.0.0.1` with a pinned public key and two distinct ports. A peer cannot
select this endpoint. A loopback relay is useful only for peers on that host.

### Host a private bootstrap node

A third instance can provide rendezvous without an external DHT. Use a
separate private account. The following example keeps every service on
loopback. For a LAN, bind the bootstrap node to its actual reachable IPv4
address and include the permitted peer IPs in each account's `allowedHosts`.

```sh
alice=$(./quince ./.quince/alice init)
bob=$(./quince ./.quince/bob init)
./quince ./.quince/alice allow "$bob"
./quince ./.quince/bob allow "$alice"
./quince ./.quince/rendezvous allow "$alice"
./quince ./.quince/rendezvous allow "$bob"
./quince ./.quince/rendezvous bootstrap 127.0.0.1 49737 &
seed_pid=$!
for account in alice bob; do
  ./quince "./.quince/$account" configure - <<JSON
{"username":"$account","httpPort":0,"pop3Port":0,"smtpPort":0,"bind":"127.0.0.1","bootstrap":[{"host":"127.0.0.1","port":49737}]}
JSON
done
./quince ./.quince/bob run &
bob_pid=$!
./quince ./.quince/alice run &
alice_pid=$!
./quince ./.quince/alice enqueue "$bob" "Private network" "Hello Bob"
```

Wait for the `sent` line and check `./quince ./.quince/bob inbox`. Stop both
accounts with `kill "$alice_pid" "$bob_pid"` and wait for them before
stopping the seed with `kill "$seed_pid"`. The seed verifies signed
registrations against its contact list. It forwards setup messages only
for registered destinations and returns replies to their original callers.
A registration is held in memory. Restarting a seed temporarily interrupts
discovery until peers register again. Each receiver controls access to
its own mailbox independently. The bootstrap process sees network addresses
and public keys, and has no end-to-end session keys.
Keep this single-hop service on a private network. It accepts up to
256 registrations, reloads contacts every 250 milliseconds and expires
registrations after 20 minutes without a refresh.

### Automatic relay fallback

Configure both accounts with the same trusted relay public key and endpoint.
A native relay uses two ports. Set `relay` to an object containing `publicKey`,
`host`, `port` and `ownerPort`. Authorize both endpoints
in its account, then run `./quince ./.quince/relay relay-serve 192.0.2.1 41501 41502`.
Use `port` 41501 and `ownerPort` 41502. The mail receiver supplies the
pairing token and connects to the owner port. By default a relay handles
one pair at a time. Between pairs it reloads contacts, resets the session and
reopens the same two ports. The first accepted connection starts a fresh
60-second session budget. For a single pair, use `relay-live` with
the same arguments.

For several pairs, use `relay-serve IP PORT OWNER_PORT SLOTS` and set
`relay.slots` on both clients. Choose 1 to 16 slots and allow two UDP
ports per slot. The [relay pilot guide](../docs/relay-pilot.md) covers
port selection, collisions, grants and monitoring.

The peers authenticate through Noise, exchange a fresh pairing credential
inside that session and try the observed mapping. When endpoint-dependent
mappings or blocked paths prevent direct delivery, both connect to the
pinned relay. It forwards encrypted UDX and has no end-to-end mail keys.
A missing or incompatible route leaves the message queued. Authorization
failures never trigger a bypass through the relay.

## Exchange a message directly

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
| `search [QUERY]`, `reindex` | [Filter decoded mail](../agent/README.md#inbox-search) or rebuild its local index. |
| `enqueue KEY_OR_ALIAS SUBJECT BODY [OPTIONS]` | Sign and queue mail. Use a path for MIME, `--inline NAME` for MIME from the media folder or `--file NAME` for a resumable snapshot. |
| `stage KEY_OR_ALIAS NAME [NAME ...]` | Create a one-use, recipient-bound SMTP grant. |
| `transfers [--all]`, `transfers resume ID`, `transfers cancel ID` | Inspect verified bytes, resume eligible work or discard a local snapshot or partial. |
| `transfers restore` | Verify the completed incoming files of a copied account and restore access to matching copies. |
| `queue [--all]` | List pending IDs. Use `--all` for delivery details in JSON lines. |
| `queue status ID`, `queue retry ID`, `queue cancel ID` | Inspect, retry with identical signed bytes or cancel an unsent job. |
| `queue clear --confirm` | Cancel all queued jobs except those in flight. Inspect skipped IDs before trying again. |
| `fetch ID IP PORT` | Request one bounded file session manually from the sender running `serve`. Repeat until the receipt is confirmed or the offer is cancelled. An idle mail worker can share this route. Use `run` for automatic transfers. |
| `send KEY IP PORT SUBJECT BODY [FILE ...]` | Persist, then attempt immediate delivery. Exit 75 means the job remains queued for retry. |
| `flush KEY IP PORT` | Attempt currently due jobs for this recipient once. |
| `worker KEY IP PORT` | Poll the queue until stopped or the recipient is removed from the whitelist. Use one worker per destination. |
| `agent HTTP_PORT POP3_PORT` | Run local HTTP, server-sent events and POP3. Both ports may be zero for automatic allocation. |
| `token` | Print the private agent credential. Keep it out of logs. |

The [storage package](../storage/README.md) requires private owner-only directories (0700) and regular files (0600). It refuses inconsistent existing key pairs. The receiver syncs the inbox before SMTP success. Senders move acknowledged jobs into `sent/`. An interrupted transfer may retry. A byte-identical redelivery from the same key is acknowledged without adding another copy while its inbox entry remains. Retries start at one second and double up to five minutes. Restart the worker with the destination route after reboot.

For explicit routes, run `agent` alongside `serve` and the selected workers. The [agent API](../agent/README.md) binds loopback, uses bearer authentication for HTTP and expects the configured POP3 username and the same token. POST /api/send queues a signed message. GET /api/events reports mailbox changes and supports bounded replay. POP3 DELE commits on QUIT.

## Explicit network routes

Direct connections use numeric IPv4 addresses. No public bootstrap network is enabled by default. For a discovery lookup, set `QUINCE_DISCOVER_FROM` to the local IPv4 address and supply the trusted bootstrap endpoint to `send`, `flush` or `worker`. Only the bootstrap host and hosts in the optional comma-separated `QUINCE_DHT_HOSTS` list are eligible for referrals. The receiving peer can run `announced LOCAL_IP PORT SEED_IP SEED_PORT`. It prints the bound port once the trusted seed has verified the signed self announcement. It accepts a single routed connection. Both addresses must be directly reachable and match the endpoints observed by the seed. Repeat the command to register again. A route can remain at the seed until expiry or replacement.

For stable, known NAT mappings set `QUINCE_PUNCH_PORT` to the local bound UDP port on each peer. The receiving peer runs `punch-receive SENDER_KEY OBSERVED_IP OBSERVED_PORT`, using the sender's mapped endpoint. Run `send` with the recipient's mapped endpoint on the other side. The two sides probe simultaneously, then authenticate on the same sockets. Obtain the observed addresses from a trusted rendezvous. Random mappings and automatic address sampling are outside this mode.

For encrypted relay fallback, initialize a third account, authorize both peers there, and run `relay IP RESPONDER_PORT INITIATOR_PORT`. It prints the two port numbers. Each endpoint pins the relay with `QUINCE_RELAY_KEY` and sets `QUINCE_RELAY_HOST` and its own `QUINCE_RELAY_PORT`. Share a fresh private `pair-token` result between the peers as `QUINCE_RELAY_TOKEN`. Use a separate token for each pair.

Run `relay-receive SENDER_KEY` at the responder port. The sender uses `send` with the ordinary direct target and its initiator relay settings. A direct connection timeout triggers relay fallback. An authenticated rejection ends the attempt. The relay handles one pair and terminates after stream shutdown or its deadline. This mode requires prior coordination between Blood peers. The live relay test uses JS-compatible control messages with a Blood-specific handoff and inner handshake.

## Verify the build

See the [Blood test driver](../e2e/README.md) and [CI workflow](../.github/workflows/blood.yml).
