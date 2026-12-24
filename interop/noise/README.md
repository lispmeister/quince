# HyperDHT Noise IK interoperability

Run from the root of a full recursive checkout on a host with loopback networking.

```sh
npm ci --ignore-scripts --no-fund --no-audit
interop/noise/run.sh
```

The runner checks the source revisions and JS entry points, runs upstream handshake, payload, HyperDHT message and encrypted stream tests and builds three Blood adapters. The [M2 suite](../crypto/README.md) checks the underlying primitives separately.

| Adapter | Evidence |
|---|---|
| [Payload](payload/verify.mjs) | Compare all 128 combinations of optional fields with HyperDHT 6.29.0, including address lists, relay metadata, UDX and stream features. Check cursor positions, versions, bounds and truncations. |
| [Stream](stream/verify.mjs) | Exercise the external handshake interface of `@hyperswarm/secret-stream` 6.9.1 in both roles. Compare opening frames, empty and large messages, one-byte fragments, unordered datagrams, tamper rejection and half-close. |
| [Session](session/verify.mjs) | Connect the actual JS `NoiseWrap` and native Blood peers in all four pairings. Verify each authenticated public key, the 64-byte transcript hash, both directional keys, holepunch secret and stream IDs. Use those keys to exchange encrypted messages in both directions. Reject a wrong responder, modified flights, a truncated request and an unsupported payload version. |

The Blood protocol implementation lives in [noise-handshake](../../deps/noise-handshake), [noise-curve-ed](../../deps/noise-curve-ed), [hyperdht](../../deps/hyperdht) and [hyperswarm-secret-stream](../../deps/hyperswarm-secret-stream). The supported handshake is `Noise_IK_Ed25519_ChaChaPoly_BLAKE2b` with the HyperDHT prologue. Other Noise patterns, the default curve used by the upstream third-party comparison suite and JavaScript stream event semantics are outside the native scope. The native payload encoder requires one-byte error and firewall codes because the reference reserves only a byte for each.

Each session uses fresh disposable keys. The driver deliberately reads split keys from the test adapter to verify reciprocity. A four-byte length wraps test pipe messages only. The encrypted stream uses its own three-byte framing. These session tests use memory and subprocess pipes. UDP delivery, discovery and NAT traversal have separate acceptance tests. The cryptography remains unaudited.
