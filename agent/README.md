# Local agent access

Run `quince ROOT agent HTTP_PORT POP3_PORT`. Both listeners bind to
`127.0.0.1`. A port of zero requests an available port. The first stdout
line is a JSON object with `http_port` and `pop_port`. Keep the persistent
credential from `quince ROOT token` private. The service never prints it.
This local interface uses plaintext TCP and has no TLS endpoint.

Use `quince ROOT run` with a configured account for SMTP submission as well.
The readiness line then includes `smtp_port` alongside the HTTP and POP3
ports. The local service accepts up to 32 simultaneous connections in total.
It uses nonblocking sockets, retains incomplete writes and closes stalled
connections. Stop the process to release its listeners.

## HTTP and server-sent events

For peer, presence and introduction endpoints see the [peer API](../docs/native-peers.md#local-http-api).

Every request requires `Authorization: Bearer TOKEN`. Use HTTP/1.1 with
one request per connection. Send JSON bodies with an explicit Content-Length.
Headers are limited to 16 KiB and JSON bodies to 10 MiB. Chunked requests are rejected.
While receiving a request or writing a response, the agent closes a connection
after 15 seconds without progress. The complete request, including headers and
body, must arrive within two minutes of acceptance. This two-minute limit
excludes file staging, response downloads and event streams.

| Method and path | Result |
| --- | --- |
| GET /api/identity | Public key and mail address |
| GET /api/inbox | Filtered summaries, total, offset and limit. Default limit 50, maximum 100 |
| GET /api/inbox/ID | Summary, decoded `text`, unfolded `headers`, current `transfers` and signed MIME in `body` |
| GET /api/inbox/ID/raw | Original message/rfc822 bytes |
| DELETE /api/inbox/ID | Delete one durable message |
| POST /api/send | Sign and queue mail to an allowed contact, returning 202 with the ID |
| GET /api/queue | Pending recipients, IDs, attempt counts and retry times |
| GET /api/queue/ID | Status of a queued, sent or cancelled message |
| POST /api/queue/ID/retry | Request another attempt with the same signed bytes |
| POST /api/queue/ID/cancel | Cancel queued mail and release its staging data |
| POST /api/queue/clear | Confirm bulk cancellation with `{"confirm":true}` |
| POST /api/stage | Snapshot `files` for `to` and return a one-use SMTP grant ID |
| GET /api/transfers | Current transfer summaries. Add `?all=true` to include complete and cancelled transfers |
| GET /api/transfers/ID | Status of one file |
| POST /api/transfers/ID/cancel | Cancel a transfer and discard its private staging data |
| POST /api/transfers/ID/resume | Recheck access and schedule an eligible transfer |
| GET /media/KEY/NAME | Verified file bytes, including support for a single HTTP byte range |
| GET /api/events | Persistent text/event-stream connection |

POST a JSON object with `to` and at least one of `subject`, `body`,
`attachments`, `files` or `inline`. The recipient can be a public key, configured alias or
Quince email address. Permit the recipient first with `quince ROOT allow KEY`.
Each entry in `attachments` has a UTF-8 filename and a standard padded base64 string.
The signed MIME including all transfer encoding must fit 10 MiB. For example

```json
{"to":"bob","subject":"Sample","attachments":[{"name":"sample.bin","base64":"AP8="}]}
```

The HTTP response confirms durable queuing. Delivery uses the configured
outgoing worker or the CLI flush command. Retrieve signed MIME including
attachments with `GET /api/inbox/ID/raw` and parse with a MIME library.

## Typed messages and replies

The following example assumes a configured alias called `bob`. The user must
have granted its resolved key. Post this JSON to `/api/send`.

```json
{"to":"bob","subject":"Review PR #42","body":"Please review the authentication changes.","contentType":"text/plain","messageType":"review-request"}
```

Set `inReplyTo` to the exact `messageId` from the request, including the angle
brackets. For example, the other user can send this reply.

```json
{"to":"alice","subject":"Re: Review PR #42","body":"Check token refresh.","messageType":"review-response","inReplyTo":"<abc123@quincemail.com>"}
```

| Optional field | Behavior |
| --- | --- |
| `contentType` | MIME type of the body, including a type such as `text/html` or `application/json`. The default is UTF-8 plain text. An optional charset parameter must specify UTF-8. Quince builds the multipart wrapper for attachments. |
| `messageType` | A single ASCII token up to 127 bytes, stored as `X-Quince-Message-Type`. |
| `inReplyTo` | A single bracketed Message-ID, including external dot-atom IDs such as `<topic=abc@example.net>`. Quince appends this parent to References if missing. |
| `references` | An optional array of bracketed Message-IDs, up to 32 entries including the parent. When omitted, a reply to the original sender inherits the ancestor chain from the local inbox. A supplied array replaces that chain. Send `[]` to include only the direct parent. |

Each Message-ID may be up to 256 bytes including the brackets.
Unsupported or repeated JSON fields return 400. Unsafe header values are
rejected before enqueue. Outer message headers can help organize mail.
The signature authenticates the MIME body only. Check the authenticated
`senderPubkey` and signed content before acting on a request.

## Inbox search

Use the same URL-encoded query with HTTP or the CLI. Quote the CLI argument
to keep the shell from interpreting `&`. Bare `inbox` continues to print IDs.

```sh
quince ROOT search 'type=review-request&subject=PR+%2342&limit=10'
quince ROOT search 'thread=%3Cabc123%40quincemail.com%3E'
curl --get --header "Authorization: Bearer $TOKEN" \
  --data-urlencode 'thread=<abc123@quincemail.com>' http://127.0.0.1:8080/api/inbox
```

| Query parameter | Selection |
| --- | --- |
| `from` | Case-insensitive substring in the address or authenticated sender key |
| `subject` | Case-insensitive substring in the decoded subject |
| `q` | Case-insensitive substring in the decoded subject, From address or body text. Excludes attachment bytes and generated transfer metadata. |
| `type` | Exact message type |
| `thread` | Exact Message-ID, individual parent or References entry |
| `in-reply-to` | Exact parent Message-ID |
| `after` | Receipt time strictly greater than this unsigned Unix millisecond value. Excludes historical records with unknown times. |
| `limit`, `offset` | Unsigned decimal counts. Limit defaults to 50 and is capped at 100. Offset defaults to zero. |

Use each parameter at most once. Unknown names, invalid percent escapes,
empty values and invalid numbers return 400. All filters must match.
`total` is the count before pagination. Newest receipts come first, with
ascending IDs for ties. Historical records without receipt times come last.

Each summary includes `id`, `messageId`, `senderPubkey`, `from`, `to`,
`subject`, `receivedAt`, `signatureValid`, `messageType`, `contentType`,
`inReplyTo`, `references`, `attachmentCount`, `attachments` and `transfers`.
The two receipt fields are null for older native records. MIME attachment
descriptions are capped at 32 entries and 8 KiB per summary. Read the
individual message for the full parsed view. Treat decoded HTML as untrusted
text. The original signed bytes remain available at `/api/inbox/ID/raw`.

The private `index/` directory is a disposable cache of decoded messages.
Search rebuilds missing or damaged entries from the inbox. Use
`quince ROOT reindex` to rebuild every current entry explicitly.

## Delivery status and cancellation

Run `quince ROOT queue` for current message IDs. Add `--all` for JSON lines
with the destination key, `attempts`, next attempt `next_ms` in Unix
milliseconds, `inFlight` and `reason`. HTTP returns these entries in a
`messages` array. Use `quince ROOT queue status ID` or `GET /api/queue/ID`
to check an individual ID even after it leaves the queue. Its `state` is
`queued`, `sent` or `cancelled`. A sent message has a peer acknowledgement.
Associated file transfers can still be in progress.

The last failed attempt reports `no route to recipient` when discovery finds no registration. Other reasons include `connection timed out`, `connection rejected`,
`transport error` or `delivery not acknowledged`. The last category means
the sender lacks a positive mail acknowledgement. A local block or an
unsupported file protocol takes precedence. Manual retry clears the previous
failure. Fresh jobs and older records without a saved reason show an empty string.

Use `quince ROOT queue retry ID` to make a permitted job eligible immediately.
Automatic retries wait one second, then double up to a five-minute cap.
A blocked job needs the peer permission restored. A recipient lacking
QFILE/1 requires a deliberate retry after an upgrade or a new inline send.

Use `quince ROOT queue cancel ID` to stop future delivery attempts. This
cannot recall a message already stored by another account. The retry
and cancel HTTP actions accept an empty request body. They return 409
if the operation cannot proceed, including while a worker is sending.
`quince ROOT queue clear --confirm` targets the IDs queued when the command
starts. CLI and HTTP bulk responses contain `cancelled` and `skipped`
ID arrays. Check the latter for in-flight jobs or concurrent changes.

## Event replay

Each SSE frame has a numeric ID, a type and JSON data. Filter events with
one comma-separated `types` query parameter. Percent-encoded separators
work too, as in `?types=message.queued%2Cqueue.updated`. Invalid or repeated
filters return 400. Grants and changes to an allowed peer's presence, aliases
or delegation emit `peer.updated`. Revocations emit `peer.revoked`.
Invitation changes emit `introduction.updated`. File changes emit `transfer.updated`. New jobs emit `message.queued`.
Retry schedules and permission changes emit `queue.updated` with the job
summary. Delivery and cancellation emit `message.sent` and
`message.cancelled`. Inbox additions and removals emit `message.received`
and `message.deleted`. Message events carry a bare `id`.

Keep the event cursor separate from the message ID. Reconnect with the
`Last-Event-ID` header to resume within the last 128 events of this
process. A restart or expired cursor produces `reconnect-hint` with
`refresh: true` and a fresh cursor. Refresh the inbox, queue and transfer
lists, peers and introductions. Query individual outstanding IDs to reconcile their outcomes.
The agent polls durable changes every 100 ms. Multiple changes between
polls can appear as just the latest state.

## Native file transfers

Place ordinary files directly in the account's `media` folder. Choose a
simple ASCII name made of letters, digits, hyphens, underscores and single
periods, up to 180 bytes. Start with a letter, digit or underscore. Avoid
a final period. Subdirectories, linked files and escaped paths are rejected.

Select up to 32 attachments per message. Use `files` to send signed offers
with a combined maximum of 4 GiB. Transfers use separate encrypted peer
sessions. A body containing a link by itself stays ordinary text.

```json
{"to":"bob","subject":"For review","files":["quince:/media/report.pdf","tables.csv"]}
```

The agent handles one HTTP file selection at a time. While it reads local
files for `/api/stage` or `/api/send`, other clients can read and queue mail.
A second HTTP selection using `files` or `inline` receives 409. Retry the
selection after the first request finishes.

With the CLI use `quince ROOT enqueue bob "For review" "" --file report.pdf --file tables.csv`.
`quince ROOT queue --all` prints JSON lines with message IDs and delivery
details. If the recipient lacks QFILE/1, cancel the original job and send a new message
with `--inline report.pdf` or HTTP `"inline":["report.pdf"]` to include a
small file in MIME. This reads the current local file. Check its contents
first. Inline files count toward the 10 MiB message limit.

`quince ROOT transfers` prints JSON lines for current files. Add `--all`
to include finished transfers. The HTTP list returns the same objects
in a `transfers` array. Use the transfer `id` with `transfers cancel ID`
or `transfers resume ID`. Cancellation is final. A blocked transfer needs
the applicable peer permission restored before it can resume.

The SSE type `transfer.updated` reports a file's `id`, associated `message`,
`sender`, `recipient`, `name`, `outgoing`, `state`, `verified` bytes, `total`
bytes, `receipt` and `senderCancelled` flags. A sender cancellation stops
automatic attempts and leaves already published files intact. After local receiver cancellation, `cancellationPending` stays true until the sender acknowledges releasing the snapshot.
For completed incoming transfers `path` is relative to the account.
An empty path means no file is available at its original publication.
After copying an account, run `quince ROOT transfers restore` with the service
stopped. For a nonempty path, prepend `/` and use the authenticated GET endpoint to
retrieve its bytes. Always use the returned name because a collision
can change the published path. Refresh `GET /api/transfers?all=true` after
a reconnect hint or service restart.

## SMTP submission

Point a local mail client at `127.0.0.1` and the configured `smtpPort`.
Use the configured username (default `user`) and the account token as
password. AUTH PLAIN and LOGIN are available after EHLO. This is a
loopback-only plaintext service. Never expose or forward this port.

Submit one recipient per transaction, for example
`RCPT TO:<user@bob.quincemail.com>` for a configured alias or replace
`bob` with a full public key. An alias still requires a permitted contact.
A second recipient gets 452 and leaves the first unchanged. Use RSET to
cancel a transaction or start another after completion.

The service supports SIZE, 8BITMIME and dot-stuffed CRLF lines. Commands
are limited to 510 bytes and message lines to 998 bytes before transparency
and CRLF. Encode binary attachments as MIME base64. The service replaces
the envelope, From, To, Message-ID and signature from trusted account data
and strips other routing headers. See [MIME submission](../mail/README.md)
for retained fields. A final 250 reports a durable queue ID. Storage
failure returns 451, and a revoked contact cannot queue a message.

To attach files outside MIME, run `quince ROOT stage bob report.pdf`
or POST `{"to":"bob","files":["report.pdf"]}` to `/api/stage`. The stage
command prints a one-use ID, also returned as `id` by HTTP. Set the custom
header and include each selected URI on its own unquoted line, in the
same order as staging. Use plain text with 7bit or 8bit transfer encoding.

```text
Subject: For review
X-Quince-Stage: REPLACE_WITH_STAGE_ID

Please review the report.
quince:/media/report.pdf
```

The grant expires after 24 hours and applies only to the staged recipient
key and snapshots. The local service strips the header before delivery.
The grant ID becomes the message ID. A wrong recipient, missing reference,
expired grant or replay gets a 550 response.

## POP3

Authenticate with `USER USERNAME` followed by `PASS TOKEN`, using the
configured username (default `user`). The maildrop lists
stable message numbers within that session. STAT, LIST, UIDL, RETR, DELE,
RSET, NOOP, CAPA and QUIT are available. DELE marks a message for removal
at QUIT. RSET cancels these marks. Disconnecting before QUIT discards them.
The HTTP and CLI interfaces can independently delete a listed message.
If another delivery reuses its ID, an older POP3 session cannot retrieve
or delete that replacement. Sizes include the final CRLF and exclude
the extra dot used for transport. For previously signed mail that lacks
a final CRLF, POP3 must add it. Use the raw HTTP endpoint or `quince ROOT
read ID` to verify those original bytes.

## Verification

Run the [compiled end-to-end tests](../e2e/README.md) from the workspace.
