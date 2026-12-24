# Encrypted SMTP and file delivery checks

Run the following from the workspace with the Blood submodules initialized.

```sh
blood build delivery_probe.main -o /tmp/quince-delivery-probe
node interop/delivery/verify.mjs /tmp/quince-delivery-probe
blood build quince.main --release -o /tmp/quince
node interop/delivery/peer.mjs /tmp/quince
node interop/delivery/files.mjs /tmp/quince
```

The native probe starts a receiver on an ephemeral IPv4 loopback port and a separate sender. The driver uses public test seeds and private temporary stores that it removes on exit. The sender queues the signed MIME before connecting. A new process then verifies the inbox record after the receiver exits.

The success case transfers a 1 MiB body through a 256 KiB UDX queue. An exact retry is acknowledged without adding a second inbox record. A different signed body with the same ID is refused and the original stays intact. The remaining cases check an unauthorized sender, invalid local MIME, a modified body sent over the encrypted stream, an early FIN during DATA, and absolute sender and receiver deadlines. Failed deliveries must remain queued.

A UDP proxy drops the final ACK and checks that the receiver acknowledges a repeated FIN. The JavaScript peer uses the repository's npm dependencies to exercise SMTP over HyperDHT. Only a positive reply to a complete DATA transfer permits archival. A lost QUIT reply cannot undo that receipt. The peer also injects an empty keepalive and a premature nonempty response during a large attachment transfer.


## QFILE/1

The sender advertises `QFILE/1` in the positive peer greeting. A file pull opens a separate authenticated connection. The recipient checks the greeting before sending any transfer ID. Each request occupies one encrypted record containing the ASCII prefix `QFILE/1 `, a 32-character lowercase hexadecimal transfer ID, and a little-endian 32-bit operation. The sender checks the authenticated recipient against its own offer. An invalid or unauthorized request receives a generic `QFILE/1 DENIED`.

| Operation | Reply |
|---|---|
| Zero-based chunk index | The 44-byte request followed by exactly the data for that chunk, split into records up to 16 KiB. The signed offer fixes the chunk size at 256 KiB and specifies the final length. |
| `0xfffffffe` | Echo after checking permission to publish, including empty files and restarts with no missing data. |
| `0xffffffff` | Echo after recording the recipient's completion receipt and releasing the source. Safe to repeat if the reply was lost. |

The recipient requests only missing indices, in ascending order. Each subsequent valid request on the same connection acknowledges that the preceding chunk passed digest verification and durable storage. The sender can answer a new chunk request with `QFILE/1 YIELD` after three seconds of service. The next session resumes from the recipient's checkpoint. Each request and reply has a six-second budget, bounded by the overall connection deadline.

The file fixture uses two temporary native accounts and a loopback UDP proxy. It kills both processes during a chunk, drops a datagram on resume, interrupts the completion exchange and checks the number of unique encrypted bytes on each restart. Additional transfers check revocation during a resume and local cancellation while a chunk is in flight. Independent HyperDHT peers try a wrong chunk under the correct identity and attempt to retrieve or acknowledge an offer addressed to another key.
