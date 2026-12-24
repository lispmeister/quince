# Encrypted SMTP delivery checks

Run the following from the workspace with the Blood submodules initialized.

```sh
blood build delivery_probe.main -o /tmp/quince-delivery-probe
node interop/delivery/verify.mjs /tmp/quince-delivery-probe
blood build quince.main --release -o /tmp/quince
node interop/delivery/peer.mjs /tmp/quince
```

The native probe starts a receiver on an ephemeral IPv4 loopback port and a separate sender. The driver uses public test seeds and private temporary stores that it removes on exit. The sender queues the signed MIME before connecting. A new process then verifies the inbox record after the receiver exits.

The success case transfers a 1 MiB body through a 256 KiB UDX queue. An exact retry is acknowledged without adding a second inbox record. A different signed body with the same ID is refused and the original stays intact. The remaining cases check an unauthorized sender, invalid local MIME, a modified body sent over the encrypted stream, an early FIN during DATA, and absolute sender and receiver deadlines. Failed deliveries must remain queued.

A UDP proxy drops the final ACK and checks that the receiver acknowledges a repeated FIN. The JavaScript peer uses the repository's npm dependencies to exercise SMTP over HyperDHT. Only a positive reply to a complete DATA transfer permits archival. A lost QUIT reply cannot undo that receipt. The peer also injects an empty keepalive and a premature nonempty response during a large attachment transfer.
