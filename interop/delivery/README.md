# Encrypted SMTP delivery checks

Run the following from the workspace with the Blood submodules initialized.

```sh
blood build delivery_probe.main -o /tmp/quince-delivery-probe
node interop/delivery/verify.mjs /tmp/quince-delivery-probe
```

Each case starts a native receiver on an ephemeral IPv4 loopback port and a separate native sender. The driver uses public test seeds and private temporary stores that it removes on exit. The sender queues the signed MIME before connecting. A new process then verifies the inbox record after the receiver exits.

The success case transfers a 1 MiB body through a 256 KiB UDX queue. An exact retry is acknowledged without adding a second inbox record. A different signed body with the same ID is refused and the original stays intact. The remaining cases check an unauthorized sender, invalid local MIME, a modified body sent over the encrypted stream, an early FIN during DATA, and absolute sender and receiver deadlines. Failed deliveries must remain queued.
