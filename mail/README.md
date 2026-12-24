# Authenticated Quince mail

`quince_mail` processes one signed SMTP transaction on an authenticated duplex connection. The transport supplies both public keys and the application looks up the remote key in its whitelist. Resolve aliases before creating the message. The wire addresses are direct Quince addresses such as `user@<64 hex digits>.quincemail.com`.

## Sending

Pass a 32-byte Ed25519 seed, recipient key, bare message ID, subject, body and optional attachments to `compose`. It normalizes text line endings to CRLF and emits signed UTF-8 MIME. Use `compose_as(username, seed, recipient, id, subject, body, attachments)` to select the local account name. Each `Attachment` has a `name` and binary `data`. The caller owns the seed and must wipe it after use.

Create `Client.new(local_key, remote_key, signed_mime)` with the authenticated destination. Feed the greeting and subsequent reply chunks to `client.feed(chunk, mut out)`. Send the accumulated output bytes in order, splitting them as needed for the encrypted transport. Clear the output buffer after sending. Check `client.accepted()` to determine whether the peer acknowledged DATA. A successful exchange finishes with QUIT and a 221 reply.

## Local submission

The [local agent](../agent/README.md) authenticates SMTP users separately from the peer-to-peer SMTP session. `mailbox_route` extracts a key or alias from an explicit Quince mailbox. The agent resolves and authorizes it before calling `submit(username, seed, recipient, id, raw)`.

Submission builds fresh From, To, Message-ID and signature headers. It retains Subject, Date, X-Quince-Message-Type, In-Reply-To, References, MIME-Version, Content-Type, Content-Disposition, Content-ID, Content-Language, Content-Description and Content-Transfer-Encoding with their continuations. Duplicate retained headers, invalid field names, malformed folds, bare CR or LF and embedded NUL are rejected. The UTF-8 MIME body remains byte-for-byte intact after SMTP dot unstuffing, including encoded binary attachments and nested multipart boundaries. Quince does not extract files to disk from untrusted MIME. Generated binary parts use standard base64 wrapped to 76 columns. Non-ASCII filenames use the UTF-8 extended parameter form.

Locally composed MIME ends with CRLF before signing so POP3 retrieval preserves the signed bytes. When any generated text line exceeds 998 octets, the composer encodes that text part as base64 with 76-column lines. The same rule applies to the text part of multipart mail.

## Parsed views

Use `compose_typed` with `Metadata` for the HTTP content type, application
tag, parent and ancestor IDs. `parse_message` returns the ordered unfolded
header fields, decoded subject and text, MIME attachment descriptions
and IDs of separately transferred files. It handles RFC 2047 B and Q
subject words, UTF-8, Latin-1, Windows-1252, base64, quoted-printable,
and nested multipart messages through depth 12 and 256 parts. The text
view joins readable text, JSON and XML parts. An attachment disposition
or filename excludes a part from the searchable body. Invalid or unsupported
encodings can leave a part absent from that view. Preserve and use the raw
message when exact bytes or a full MIME implementation are needed.

For a signed QFILE/1 wrapper, the first part contains the user's original
MIME content. Search excludes the generated reference list and manifest.
The local [agent](../agent/README.md#inbox-search) reads current transfer
status separately on each query.

## Receiving

1. Call `Server.new(local_key, remote_key, allowed, mut out)` and send its greeting or refusal.
2. Pass incoming bytes to `server.feed(chunk, mut out)`. Flush output even when `feed` returns false. Stop when `server.closed()` becomes true.
3. When `server.take_mail()` returns a message, the envelope, key-bearing headers and body signature have passed validation. Pause input until storage completes.
4. Call `server.ack(true, mut out)` only after a durable write or confirmation of a previously stored identical delivery. On failure, `server.ack(false, mut out)` sends a temporary 451 failure and closes. Only a successful storage acknowledgement sends the final 250.

The session accepts fragmented commands, replies and DATA, including splits inside UTF-8 sequences. It supports HELO, EHLO, SIZE, 8BITMIME, NOOP, RSET and QUIT. Pipelining across the storage boundary is rejected. The transport owns idle timeouts and connection shutdown.

## Signature and limits

The existing [Quince signature](../src/crypto.ts) is Ed25519 over BLAKE2b-256 of exactly the bytes after the first CRLF blank line. The signature leaves all outer headers, including Subject and Message-ID, unauthenticated. The receiver separately requires the SMTP envelope and MIME addresses to agree with the authenticated keys and each other. Treat `message_id(mime)` as an identifier supplied by that sender and check stored contents when detecting a retry.

The maximum signed MIME size is 10 MiB including headers and base64 expansion. Outer headers are limited to 64 KiB with 998 bytes per line. SMTP command and reply lines allow 512 bytes including CRLF. Each session accepts up to 64 commands and 64 reply lines. Generated messages allow a 900-byte subject and up to 32 attachments with UTF-8 filenames of at most 200 bytes, excluding path separators, double quotes and ASCII control characters. Message IDs use 1–128 ASCII letters, digits, underscores, hyphens and interior nonconsecutive dots.

Run `blood test quince_mail --engine vm` and `blood test quince_mail --engine native`. To cross-check the TypeScript implementation, install the locked Node dependencies and run the following from the workspace with Node 26.

```sh
blood build mail_codec.main -o /tmp/quince-mail-codec
node interop/mail/codec/verify.mjs /tmp/quince-mail-codec
```
