# Blind relay verification

Run `interop/relay/run.sh` after installing the locked JS references. The pairing adapter compares Protomux and blind-relay frames in both JavaScript roles. The live test uses three native processes and two loopback UDP ports. Both clients establish separate authenticated control connections to the relay, then use a shared pairing token to request opposite roles. The relay checks the sending endpoint and stream ID and changes only the destination stream ID.

The clients authenticate one another again inside the paired stream and each verifies 65,537 bytes. The relay counts datagrams and waits for both FIN acknowledgments. A second test requires different tokens to fail before data forwarding. All fixture identities and tokens are public test values.

The [native service](../../deps/blind-relay/BLOOD.md) handles one pair at a time. Automatic relay selection and the JavaScript HyperDHT relay negotiation are outside the live test. The pairing messages interoperate with JS. The two-port socket handoff and framed inner IK exchange currently require Blood peers.
