# Local agent access

Run `quince ROOT agent HTTP_PORT POP3_PORT`. Both listeners bind to
`127.0.0.1`. A port of zero requests an available port. The first stdout
line is a JSON object with `http_port` and `pop_port`. Keep the persistent
credential from `quince ROOT token` private. The service never prints it.
This local interface uses plaintext TCP and has no TLS endpoint.

The server accepts up to 32 simultaneous connections across both listeners.
It uses nonblocking sockets, retains incomplete writes and closes stalled
connections. Stop the process to release its listeners.

## HTTP and server-sent events

Every request requires `Authorization: Bearer TOKEN`. Use HTTP/1.1 with
one request per connection. Send JSON bodies with an explicit Content-Length.
Headers are limited to 16 KiB, bodies to 1 MiB. Chunked requests are rejected.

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

POST a JSON object with `to` and at least one of `subject` or `body`.
The recipient can be a 64-digit public key or a Quince email address.
Permit the recipient first with `quince ROOT allow KEY`. Delivery uses the
separate CLI flush or worker command. The HTTP response confirms queuing.

Each SSE frame has a numeric ID, a type and JSON data containing the message
ID. The service publishes `message.queued` for HTTP sends, `message.received`
for new inbox IDs, and `message.deleted` for removals. A comma-separated
`types` query parameter filters events. Use the Last-Event-ID header to
resume within the last 128 events of this process. Refresh the inbox and
queue after a restart or reconnect hint. The server samples durable inbox
IDs every 100 ms. Changes that cancel out between scans can be missed.

## POP3

Authenticate with `USER user` followed by `PASS TOKEN`. The maildrop lists
stable message numbers within that session. STAT, LIST, UIDL, RETR, DELE,
RSET, NOOP, CAPA and QUIT are available. DELE marks a message for removal
at QUIT. RSET cancels these marks. Disconnecting before QUIT discards them.
The HTTP and CLI interfaces can independently delete a listed message.

## Verification

Run the following from the workspace with the locked Node dependencies installed.

```sh
blood test quince_agent --engine vm
blood test quince_agent --engine native
blood build quince.main -o /tmp/quince
node interop/agent/verify.mjs /tmp/quince
```
