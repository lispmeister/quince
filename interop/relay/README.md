# Blind relay verification

Run `interop/relay/run.sh` after installing the locked JS references. The pairing adapter compares Protomux and blind-relay frames in both JavaScript roles. The live test uses three native processes and two loopback UDP ports. Both clients establish separate authenticated control connections to the relay, then use a shared pairing token to request opposite roles. The relay checks the sending endpoint and stream ID and changes only the destination stream ID.

The clients authenticate one another again inside the paired stream and each verifies 65,537 bytes. The relay counts datagrams and waits for both FIN acknowledgments. A second test requires different tokens to fail before data forwarding. All fixture identities and tokens are public test values.

The [mixed suite](mixed/verify.mjs) runs JavaScript and native endpoints
through both kinds of relay. It exchanges the initial peer IK flights over
fixture pipes. Live authenticated relay control and paired data streams then
share UDP sockets. The [native service](../../deps/blind-relay/BLOOD.md)
accepts one pair using two ports. A JavaScript relay uses one port.
The [NAT lab](../nat/README.md) negotiates the pairing credential inside
the encrypted DHT handshake and verifies automatic fallback for signed mail.
