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

Every request requires `Authorization: Bearer TOKEN`. Use HTTP/1.1 with
one request per connection. Send JSON bodies with an explicit Content-Length.
Headers are limited to 16 KiB and JSON bodies to 10 MiB. Chunked requests are rejected.

| Method and path | Result |
| --- | --- |
| GET /api/identity | Public key and mail address |
| GET /api/inbox | Message summaries, total, offset and limit. Default limit 50, maximum 100 |
| GET /api/inbox/ID | Summary plus signed MIME text in `body` |
| GET /api/inbox/ID/raw | Original message/rfc822 bytes |
| DELETE /api/inbox/ID | Delete one durable message |
| POST /api/send | Sign and queue mail to an allowed contact, returning 202 with the ID |
| GET /api/queue | Pending recipients, IDs, attempt counts and retry times |
| GET /api/events | Persistent text/event-stream connection |

POST a JSON object with `to` and at least one of `subject`, `body` or
`attachments`. The recipient can be a public key, configured alias or
Quince email address. Permit the recipient first with `quince ROOT allow KEY`.
Each attachment has a UTF-8 filename and a standard padded base64 string.
The signed MIME including all transfer encoding must fit 10 MiB. For example

```json
{"to":"bob","subject":"Sample","attachments":[{"name":"sample.bin","base64":"AP8="}]}
```

The HTTP response confirms durable queuing. Delivery uses the configured
outgoing worker or the CLI flush command. Retrieve signed MIME including
attachments with `GET /api/inbox/ID/raw` and parse with a MIME library.

Each SSE frame has a numeric ID, a type and JSON data containing the message
ID. The service publishes `message.queued` for HTTP and SMTP sends, `message.received`
for new inbox IDs, and `message.deleted` for removals. A comma-separated
`types` query parameter filters events. Use the Last-Event-ID header to
resume within the last 128 events of this process. Refresh the inbox and
queue after a restart or reconnect hint. The server samples durable inbox
IDs every 100 ms. Changes that cancel out between scans can be missed.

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

Run the following from the workspace with the locked Node dependencies and Python 3 installed. The client test uses Python's standard `poplib`.

```sh
blood test quince_agent --engine vm
blood test quince_agent --engine native
blood build quince.main -o /tmp/quince
node interop/agent/verify.mjs /tmp/quince
```
