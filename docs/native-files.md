# Send and recover a native Quince attachment

Use two native accounts with a route and mutual key grants. The
[private bootstrap example](../app/README.md#host-a-private-bootstrap-node)
starts both on one machine. Keep both services running until the sender
has a receipt. The sender must be reachable for the recipient to fetch
the bytes, even after the mail arrives.

## Send a file

`init` creates a private `media` folder. Choose a file you own directly
inside it. Names can contain 1–180 ASCII letters, digits, underscores,
hyphens and periods. A name cannot start with a period or hyphen, end in
a period, or contain consecutive periods. Links, nested paths and escaped
names are rejected.

With `bob` set to the recipient's public key, run the following in a
directory where `report.pdf` is a file you want to share.

```sh
cp report.pdf ./.quince/alice/media/report.pdf
quince ./.quince/alice enqueue "$bob" "For review" "See the report" --file report.pdf
quince ./.quince/alice queue --all
quince ./.quince/alice transfers --all
```

Use `--inline` for a message to your own key. Resumable offers require a
different recipient. If an older client queued a self-addressed offer,
cancel that queue job and submit it again using inline MIME.

Repeat `--file` for several files. The name `quince:/media/report.pdf`
also works as its argument. Only explicit selection takes a snapshot.
Subsequent edits to the source won't change the offered bytes. A forwarded
link by itself authorizes nothing.

For an HTTP client, send the file names in the `files` array of
`POST /api/send`. Use the recipient's key or a configured alias.
A 202 response gives you the queued message ID.

```json
{"to":"bob","subject":"For review","files":["report.pdf","tables.csv"]}
```

For SMTP, use `quince ./.quince/alice stage "$bob" report.pdf` first. Enter the
returned ID in an `X-Quince-Stage` header and include
`quince:/media/report.pdf` on a line by itself in the plain-text body.
The grant is single-use, expires after 24 hours, and is bound to the
recipient. See [SMTP submission](../agent/README.md#smtp-submission)
for encoding and ordering rules.

## On the receiving account

The mail contains a readable reference and a signed manifest. Read it
immediately with POP3, the CLI or HTTP. The recipient then requests
missing chunks over separate encrypted sessions. A failed transfer
doesn't redeliver the message.

```sh
quince ./.quince/bob inbox
quince ./.quince/bob transfers
quince ./.quince/bob transfers --all
```

Each JSON line has its own transfer `id` and the associated `message` ID.
Check `verified` against `total` in bytes. Use the returned `path` relative
to Bob's account only after completion. For example, a file can appear at
`media/<alice-key>/report.pdf`. If a name is taken, the receiver chooses a
different name. A name already used for a completed transfer remains
reserved after archival. A whole-file digest check and fresh permission checks
precede publication. A receipt releases the sender's private snapshot.

| State | What to do |
| --- | --- |
| `pending` | Ensure the offer has been delivered. Check the sender's queue and that both accounts are running. |
| `active` | Watch verified bytes advance. The service yields between sessions for other traffic. |
| `interrupted` | Allow automatic reconnects. Restarting `run` rechecks partial data and requests only missing or invalid chunks. |
| `blocked` | Check grants on both accounts. Restore permission only after verifying the keys. Then resume. |
| `failed` | Check disk space, private file permissions and the sender's retained snapshot. Correct the problem before resuming. |
| `cancelled` | The local partial file or snapshot has been discarded. A new send requires fresh selection. |
| `complete` | Open the published path on the receiver. A pending receipt can still be retried independently. |

To check recovery, stop Bob's service while verified bytes are between
zero and the total. Restart it with `quince ./.quince/bob run`. Leave Alice running
and compare `transfers --all` against the checkpoint. A verified file can
be opened before Alice sees the final receipt. Use `queue status MESSAGE_ID`
on Alice to inspect the mail independently.

Use the **transfer ID** in the following commands. Cancellation is final
for the selected transfer. When the sender cancels and the receiver reconnects, it retires the pull and discards any unpublished partial.
The status then includes `senderCancelled: true`. A delivered message and
any published file remain available. No further receipt is required.

When the recipient cancels, the partial is discarded immediately. The
recipient keeps a small work record with `cancellationPending: true` and
retries the notice on authenticated connections, including after restart.
Both grants must still be active. On acknowledgement the sender has released
its snapshot and the recipient clears the flag. Either side can cancel
locally if the other stays offline.

```sh
quince ./.quince/bob transfers resume TRANSFER_ID
quince ./.quince/bob transfers cancel TRANSFER_ID
```

Authenticated clients can use `GET /api/transfers?all=true`,
`GET /api/transfers/ID` and `POST /api/transfers/ID/resume` or
`POST /api/transfers/ID/cancel`. Subscribe to `transfer.updated` on
`/api/events`. Refresh the list after reconnecting. To download, send
an authenticated GET to `/` followed by the returned path. A single
byte range such as `Range: bytes=0-9` is supported. Never serve the
account directory with a general-purpose web server.

## Recover files from a backup

After [restoring the account](../app/README.md#back-up-and-restore-an-account),
keep its services stopped and run `quince ./.quince/bob transfers restore`. This
reads completed incoming files, verifies their size and digest, and binds
each verified transfer to the copied file. The command can take time on a
large account. It also checks interrupted publications against the offer.
A verified final name is recovered even if the private partial was already
removed. A verified partial with no final name resumes on the next session.
Conflicts and missing publication data appear in `rejected`. The restore
command never needs a connection to the sender.

Read the JSON counts for `verified`, `missing` and `invalid`. Missing files
may have been archived. A nonzero exit with `rejected` IDs means some
files failed validation. Check those files and permissions against the
backup and rerun the command. A completed transfer with an empty `path`
has no current download. An old ambiguous URL shared by two historical
transfers is refused. Retained files count against quota even before
verification.

## Limits and fallback

QFILE/1 uses 256 KiB chunks and BLAKE2b-256 digests. Up to 32 attachments
can share a message. The out-of-band files can total up to 4 GiB. Only
the signed manifest and MIME content count toward the 10 MiB mail limit.
The data stream uses 16 KiB records. Peers that advertise `QFILE-RANGE/4`
can serve up to four contiguous missing chunks per request. Other native
QFILE/1 peers continue with single chunks. Each complete chunk is checked
and saved independently, including when a later chunk in the range is
interrupted. Revoking a grant stops further requests. Data already queued
on the connection may still arrive.

A six-second idle timer advances
with the transfer, within each bounded connection. A link too slow to
finish even one 256 KiB chunk within the session budget cannot progress.
Retry on a faster route. Allow room for a private copy on each side. The account budget is 16 GiB
and 4,096 reserved or retained files. Move received files out of the media
folder to reclaim space. Moving a file also removes its HTTP availability.

If `queue --all` reports `unsupported QFILE/1`, the peer declined this
mode before mail submission. Cancel the queued job before sending a new
message. For a small file, check the current source, then use
`--inline report.pdf` or HTTP `"inline":["report.pdf"]`. Base64 expansion
counts toward the mail limit. A regular positional file argument also
uses inline MIME. No third-party storage service is involved.
