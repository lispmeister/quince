# Native peer management

Use a separate native account directory for each person. Exchange the public keys from `quince ROOT init` through a trusted channel. Confirm the full keys before granting access. Never share the identity file or the local API token.

## Add a peer and choose a name

Both sides must authorize the other public key. Once Alice and Bob have configured a route, they can use these commands.

```sh
quince ./.quince/alice peers add "$BOB_KEY"
quince ./.quince/bob peers add "$ALICE_KEY"
quince ./.quince/alice peers alias review "$BOB_KEY"
quince ./.quince/alice peers show review
quince ./.quince/alice enqueue review "Question" "Can you review the report?"
```

`peers` prints one JSON record per known key, including revoked keys and keys named by an alias. Each record includes `key`, `aliases`, `allowed`, `delegated`, `blockedMail`, `blockedTransfers` and `presence`. The shorter `contacts` command lists just the allowed keys. Only authenticated contact establishes reachability.

An alias selects a key. Grant access separately with `peers add KEY` or `allow KEY`. If a name is taken, inspect the existing key before confirming a replacement.

```sh
quince ./.quince/alice peers show review
quince ./.quince/alice peers alias review "$CAROL_KEY" --replace "$BOB_KEY"
quince ./.quince/alice peers unalias review "$CAROL_KEY"
quince ./.quince/alice peers revoke "$BOB_KEY"
```

Replacing a name requires the current key to match. It leaves grants and queued destinations unchanged. Aliases created before `configure` survive the first configuration. Later configuration updates preserve existing names. Use `peers unalias` to remove one.

Revocation also removes delegation for that key. The peer record reports blocked work. Use `queue --all` and `transfers --all` to inspect individual jobs. Stored mail remains available. Only an explicit local grant can restore a revoked key.

## Introduce two people

Alice already allows Bob and Carol. Bob and Carol each allow Alice. With all three accounts running, Alice can propose Carol to Bob and Bob to Carol.

```sh
quince ./.quince/alice introduce "$BOB_KEY" "$CAROL_KEY"
quince ./.quince/alice introduce "$CAROL_KEY" "$BOB_KEY"
quince ./.quince/bob introductions
quince ./.quince/carol introductions
```

Each send returns a signed request. The authorized service delivers it over an authenticated session. Each recipient checks the introducer, target and proposed peer key in their own `request` object before acting on its `id`.

```sh
quince ./.quince/bob introductions accept "$BOBS_REQUEST_ID"
quince ./.quince/carol introductions accept "$CAROLS_REQUEST_ID"
```

Use `introductions reject ID` to decline. Accepting a request adds only the proposed key to the recipient's local whitelist. Both approvals are needed for direct mail and files.

Requests expire after one day by default. Supply a final lifetime in seconds from 1 through 604800 to `introduce`. Requests sign the unique ID, three public keys, issue time and expiry. Times are Unix seconds. The receiver permits up to 60 seconds of forward clock skew. Each account stores up to 512 incoming and 512 outgoing records, reclaiming expired records as space is needed.

Delegation is off by default. `quince ./.quince/bob peers delegate "$ALICE_KEY" on` lets Alice authorize new contacts for Bob. Use `off` to end that permission. The rule applies only to new requests from that exact key. It cannot grant a revoked key, change a prior rejection or approve a pending request on replay.

## Local HTTP API

Use the bearer credential from `quince ROOT token` on loopback. Send JSON for requests with bodies. All mutations require a key or request ID.

| Method and path | Request or result |
|---|---|
| `GET /api/peers` | `{"peers":[...]}` |
| `GET /api/peers/KEY_OR_ALIAS` | Peer record |
| `POST /api/peers` | `{"key":"PUBLIC_KEY"}` grants access |
| `DELETE /api/peers/KEY` | Revokes access and returns the peer record |
| `POST /api/peers/KEY/alias` | `{"alias":"review"}` with optional `"replace":"OLD_KEY"`. A conflict returns 422 with both keys. |
| `DELETE /api/peers/KEY/alias/NAME` | Removes the name if the key still matches |
| `POST /api/peers/KEY/delegate` | `{"enabled":true}` or `{"enabled":false}` |
| `POST /api/introductions` | `{"target":"BOB_KEY","peer":"CAROL_KEY","ttl":86400}`. The optional lifetime is in seconds. A 202 response returns the queued request. |
| `GET /api/introductions` | `{"introductions":[{"request":{...},"state":"pending"}]}` |
| `POST /api/introductions/ID/accept` | Explicit local approval, empty body |
| `POST /api/introductions/ID/reject` | Decline, empty body |

## Presence and capabilities

`quince ROOT presence` displays the local setting. Announcements are off
by default. Use `quince ROOT presence available`, `busy`, `away` or `off`
to change it. With a configured route, the service sends a change and
refreshes an enabled status about every 30 seconds. Turning it off sends
a final update to allowed peers who may still see a recent status. If a
mail or file session is using the connection, the worker retries after it
is free. Unacknowledged withdrawals survive restart until the 90-second
status lifetime ends. A peer can still observe sessions where you exchange
mail, files or introductions. Only allowed peers receive status or capabilities.

Authenticated HTTP clients use `GET /api/presence` or
`POST /api/presence` with a body such as `{"status":"busy"}`. Inspect
`presence` in the peer record. `lastContact` and `updated` are local Unix
timestamps in milliseconds. Zero means no observation. A successful manual
or automatic mail or file session refreshes `lastContact` and sets
`reachable` to true. False means reachability is unknown. An observed
status expires to `unknown` after 90 seconds, even if newer mail arrived.
The last advertised `capabilities` describe supported message types
(`*` allows custom types), file protocol versions, chunk size and byte
limits. The actual send still checks the current connection.

Watch the authenticated `/api/events` stream for `peer.updated`,
`peer.revoked` and `introduction.updated`. Refresh the lists after
reconnecting. A pending request never grants access. If an approval was
interrupted, inspect the peer's current grant before resuming the decision.

## Optional private directory

A directory publishes key suggestions for human review. Keep it separate
from the seed and mail accounts. It uses encrypted QDIR/1 sessions with
a pinned server key. To start a disposable local directory that accepts
Alice and Bob, run the following in a separate terminal and save the first
command's public key.

```sh
quince ./.quince/directory-account init
quince ./.quince/directory-account allow "$ALICE_KEY"
quince ./.quince/directory-account allow "$BOB_KEY"
quince ./.quince/directory-account directory-serve 127.0.0.1 49738
```

Add the following field to each user's configuration, replacing the
placeholder with the public key you verified. Keep the existing route
settings. Stop the account service before running `configure`, then
restart it.

```json
{"directory":{"host":"127.0.0.1","port":49738,"publicKey":"DIRECTORY_KEY"}}
```

```sh
quince ./.quince/alice directory publish alice
quince ./.quince/bob directory list
quince ./.quince/bob directory lookup alice
quince ./.quince/alice directory withdraw alice
```

The service holds up to 100 names of up to 32 lowercase ASCII letters,
digits, underscores, hyphens or periods, using the same restrictions on
punctuation as media filenames. Only the authenticated owner can republish
or withdraw a name. All clients admitted to that directory can see active
listings. There is no automatic registration, lookup or grant. Verify the
key independently and use `peers add KEY` if you approve. A directory
outage leaves known-key mail and transfers available.
