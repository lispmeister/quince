# Quince cryptography interoperability inventory

This inventory covers [Plan 001](../../QUINCE-BLOOD-PLAN-001.md) M2 primitives and their M3 session consumers. Use public fixtures and disposable test identities. Keep all JavaScript and native bindings in the reference environment. Byte compatibility leaves the separate production security review outstanding.

## Reproduce the M2 comparisons

From a recursive Quince checkout with full submodule history, Node 26 and the latest stable Blood compiler, run the following commands at the root.

```sh
npm ci --ignore-scripts --no-audit --no-fund
blood test --engine vm
blood test --engine native
blood check
blood lint
interop/crypto/run.sh
```

The [runner](run.sh) compares reference entry points with installed packages, checks ancestry and original JS files, and runs the unmodified Hypercore Crypto suite, Noise curve XX example and Noise cipher tests. It installs the two JS test frameworks in a disposable directory and builds five test-only command-line adapters. The test scripts use public vectors and throwaway keys. Never supply production keys. Some adapters deliberately emit intermediate key material for comparison.

| Blood implementation | Independent checks |
|---|---|
| [Hypercore Crypto](../../deps/hypercore-crypto) | [Identity](identity/verify.mjs) compares Ed25519 keys, detached signatures, hash batches and namespace selectors. [SecretBox](secretbox/verify.mjs) checks both directions, nonce layouts, boundaries and authentication. [SecretStream](secretstream/verify.mjs) checks headers, records, associated data, rekey, FINAL, replay and corruption. |
| [Noise Curve Ed](../../deps/noise-curve-ed) | [Curve tests](curve/verify.mjs) compare seeded keys, explicit scalar agreement, reciprocal DH and rejection of invalid points. The port carries the required private operations from Blood 0.0.22 with its MIT notice. |
| [Noise Handshake](../../deps/noise-handshake) | [Symmetric tests](symmetric/verify.mjs) compare HMAC, both HKDF blocks using empty info, the IETF cipher and message limits. |

SecretBox and SecretStream share the Hypercore Crypto package. The protocol implementations use Blood primitives and have no runtime sodium dependency. The inventory below describes API availability at the beginning of the port. The [acceptance ticket](../../.tickets/qui-wqyj.md) records tested revisions. Sessions are covered separately in M3.

## Reference versions

On 24 December 2026 the reference environment used Node 26.15.1, Linux x86-64, and `npm ci --ignore-scripts` with Quince’s [lockfile](../../package-lock.json). Each link below pins the source tree used to inspect upstream tests. The published JS entry points match those revisions, except that `sodium-universal` generates its Node entry point at publication.

| Locked package | Relevant code | Upstream tests or fixtures |
|---|---|---|
| [hypercore-crypto 3.6.1](https://github.com/holepunchto/hypercore-crypto/tree/fb5ce6da30660db7489940b13940757a6e7f7fee) | `index.js` | `test.js` for key pairs, signatures, batch hashes and namespaces |
| [sodium-universal 5.0.1](https://github.com/holepunchto/sodium-universal/tree/a8aa011f2de3555f46af26253ecff3fe3f9513bc) | `build-scripts/generate.js` emits `index.js` | Node delegates to `sodium-native` |
| [sodium-native 5.0.10](https://github.com/holepunchto/sodium-native/tree/1acca489656a248ab91cb8d8767ca2052fc862a1) | `index.js` and `binding.cc` | `test/` files in the M2 table below |
| [noise-curve-ed 2.1.0](https://github.com/holepunchto/noise-curve-ed/tree/c58b822af403fd1966d46c6f5e116932cba3c1eb) | `index.js` | `test.js` exercises XX |
| [noise-handshake 4.2.0](https://github.com/holepunchto/noise-handshake/tree/dc1f9c4398fa4335bbfdca5c4af25fdfdba86057) | `noise.js`, `cipher.js`, `symmetric-state.js`, `hkdf.js`, `hmac.js` | `test/{handshake,payload,against-ref,cipher}.js` |
| [sodium-secretstream 1.2.0](https://github.com/mafintosh/sodium-secretstream/tree/ca011b60dc77188c8003dd06900d763e8682c876) | `index.js` | `example.js` demonstrates use. Its test command only runs a style check. |
| [@hyperswarm/secret-stream 6.9.1](https://github.com/holepunchto/hyperswarm-secret-stream/tree/3df4ba9571a8122227f66ae62aa6c2488547246b) | `index.js`, `lib/handshake.js` | `test.js` covers external handshakes, tiny chunks, invalid frames and unordered messages |
| [hyperdht 6.29.0](https://github.com/holepunchto/hyperdht/tree/4b0f9092c44eb40e9cf9799d76d3fe8da107b329) | `lib/{constants,crypto,noise-wrap,messages,persistent,secure-payload,refresh-chain}.js` | `test/{connections,noncustodial,messages,announces,holepuncher}.js` |
| [dht-rpc 6.26.2](https://github.com/holepunchto/dht-rpc/tree/3e6aa62669d41eed40a0eaeda0b56a44360d4930) | `lib/{peer,io}.js` | `test.js` |
| [blind-relay 1.4.0](https://github.com/holepunchto/blind-relay/tree/14f3673be76469e69908f1517aa6648a1dcccb79) | `index.js`, `token` | `test.mjs` |

The [libsodium test snapshot](https://github.com/jedisct1/libsodium/tree/35770039a37d1d96b03e3afe05c757973eb12063/test/default) comes from the [dependency assessment](../../spec/BLOOD-DEPENDENCIES.md). The binding’s `CMakeLists.txt` fetches a moving `stable` branch. The exact libsodium commit inside the npm prebuild remains unverified.

## M2 primitive tests

Lengths are bytes. API names refer to `std.crypto` unless qualified. Checked the public signatures in the [Blood 0.0.22](https://github.com/anomalyco/blood/tree/v0.0.22/std/crypto) skill’s `std.sig`, compiler `#22a8a91f`. Repeat the check after each upgrade. An API match identifies a candidate for testing. A gap means no direct public equivalent was found in that version.

| Operation and format | Blood API or gap | Reference cases |
|---|---|---|
| Random bytes for message IDs (16), relay tokens and seeds (32). Clear transient key buffers when finished. | `std.sys.Random.bytes`, `Secret`, `std.mem.volatile_zero` | `randombytes.js`, `memory.js` in sodium-native. Assert lengths and failure handling, never fixed production randomness. |
| Ed25519 seed 32 → public key 32 and sodium secret key 64 (`seed ‖ public`). Message bytes → detached signature 64. Verify against the public key. | `ed25519_public`, `ed25519_sign_bytes` take a seed. `ed25519_verify_bytes` returns `SignatureCheck`. Check the stored public half before importing a secret key. | `crypto_sign.js`, `fixtures/crypto_sign.json` rows [seed, public, signature, message], [RFC 8032 section 7.1](https://www.rfc-editor.org/rfc/rfc8032#section-7.1). Include changed message and wrong key. |
| BLAKE2b over bytes or ordered chunks, output 32 for mail, namespaces and DHT, 64 for Noise. Select output length before hashing. Keyed mode for tokens and stream IDs. | `blake2b`, `blake2b_keyed`, `Blake2b.update` with `new_with_len` or `new_keyed` | `crypto_generichash.js`, hypercore-crypto `test.js`. Compare chunked and contiguous inputs. |
| Ed25519 Noise adapter. `noise-curve-ed.dh` takes a peer point 32 and a local sodium secret 64 or explicit scalar 32, returns a point 32. The seed path uses SHA-512 (64 output). | `sha512` available. Gap for `crypto_scalarmult_ed25519_noclamp`. `x25519_shared` uses a different representation. | `crypto_hash_sha512.js` and libsodium `scalarmult_ed25519.c`. Exercise both adapter input forms and invalid input handling. |
| Noise HMAC-BLAKE2b (block 128, digest 64) and HKDF. IK uses a 64-byte chaining key, DH output or empty input, empty info, two 64-byte output blocks. | Gap for HMAC/HKDF with BLAKE2b. Blood’s SHA-based HKDF and BLAKE2b keyed mode differ from this operation. | Use the locked `hmac.js` and `hkdf.js` as separate reference functions. Verify the split with public test inputs before testing sessions. |
| IETF ChaCha20-Poly1305. Key 32, nonce 12, associated data and plaintext → ciphertext followed by tag 16. | `chacha20_poly1305_seal` and `chacha20_poly1305_open` | `crypto_aead_chacha20poly1305_ietf.js`, [RFC 8439 section 2.8.2](https://www.rfc-editor.org/rfc/rfc8439#section-2.8.2). Reject altered tags and associated data. |
| [SecretBox](https://doc.libsodium.org/secret-key_cryptography/secretbox) for hole punching and unordered datagrams. XSalsa20-Poly1305 key 32, nonce 24 → MAC 16 followed by ciphertext. | Gap for XSalsa20 and `crypto_secretbox_easy` / `open_easy`. | `crypto_secretbox.js` plus libsodium `secretbox_easy.c` and `secretbox_easy.exp` for a fixed 131-byte message. |
| [SecretStream](https://doc.libsodium.org/secret-key_cryptography/secretstream) for ordered data. XChaCha20-Poly1305 key 32, header 24, stateful records with 17 bytes overhead. The JS wrapper uses no associated data and exposes MESSAGE and FINAL. | Gap for sodium push/pull state, header and rekey behavior. Blood exposes `chacha20_block` and `poly1305_mac`. | `crypto_secretstream.js` and libsodium `secretstream_xchacha20poly1305.c`. Feed a generated header and ordered records to the other implementation. Check final tags, rekey, corruption and ordering. |

### Public reference values

Verified the following with the locked Node packages. The M2 adapters independently exercise these operations in Blood.

| Input | Expected result |
|---|---|
| UTF-8 `Hello, World!`, unkeyed BLAKE2b-256 | `511bc81dde11180838c562c82bb35f3223f46061ebde4a955c27b3f489cf1e03` |
| Same input with 32-byte key formed by repeating ASCII `lo` 16 times | `f4113fe33d43c24c54627d40efa1a78838d4a6d689fd6e83c213848904fffa8c` |
| `hypercore-crypto.namespace('hyperswarm/secret-stream', 3)[0]` | `a931a0155b5c09e6d28628236af83c4b8a6af9af60986edeede9dc5d63192bf7` |
| [First sodium-native signature fixture](https://github.com/holepunchto/sodium-native/blob/1acca489656a248ab91cb8d8767ca2052fc862a1/test/fixtures/crypto_sign.json), empty message | Public key and signature match the fixture byte for byte. Detached verification returns true. |

## M3 session tests

Run JavaScript ↔ Blood with each side initiating. Include JS ↔ JS as a control and Blood ↔ Blood for native operation. Use fresh test key pairs. Compare live transcripts within each session, since independently generated ephemeral keys and stream headers vary.

1. **HyperDHT IK.** `lib/noise-wrap.js` selects `Noise_IK_Ed25519_ChaChaPoly_BLAKE2b`, a known responder key, `NS.PEER_HANDSHAKE` prologue and Compact Encoding `noisePayload` messages. `noise-handshake/test/against-ref.js` uses the default 25519 adapter. The curve package’s XX test also leaves the HyperDHT case uncovered. Exercise `NoiseWrap` itself, including an unexpected responder and a rejected payload.
2. **Transcript and directional keys.** Check the 64-byte handshake hash, authenticated remote static keys, and reciprocal 32-byte TX/RX values. `cipher.js` uses the running digest as associated data and writes the little-endian 32-bit counter at offset 4 in a zeroed 12-byte nonce. Compare the 32-byte holepunch secret and role-specific stream IDs, both keyed BLAKE2b outputs using the handshake hash.
3. **Ordered frames.** Supply the external handshake to `@hyperswarm/secret-stream`. Its standalone default is XX with an empty prologue. Verify the 3-byte little-endian length, then the initial 32-byte stream ID and 24-byte header. Later length-prefixed records carry the SecretStream overhead. Test fragmented frames and shutdown. The outer stream’s `_final` ends the raw stream directly.
4. **Datagrams.** For unordered sends, the 8-byte transmitted counter expands to a nonce with 16 trailing zeros. For `hyperdht/lib/secure-payload.js` the full 24-byte random nonce precedes the SecretBox output. Test the formats independently.

## Later integration boundaries

- **DHT.** `hypercore-crypto.namespace` hashes the name to 32 bytes and hashes that digest plus a one-byte selector to 32 bytes. HyperDHT uses `hyperswarm/dht` with selectors 4, 5, 6, 0, 1. DHT-RPC hashes the 6-byte encoded IPv4 address and port for peer IDs. Both `dht-rpc/lib/io.js` and `hyperdht/lib/secure-payload.js` hash the UTF-8 host string with their own 32-byte local secret for a 32-byte token. DHT-RPC accepts the current or previous secret. For announce and unannounce, `persistent.js` signs the namespace followed by a 32-byte batch hash of target, ID, token, encoded peer and optional refresh bytes. Exercise these inputs after the corresponding encoders exist.
- **Quince.** [Identity](../../src/identity.ts) stores public and secret keys as 64 and 128 hex characters. [Signing](../../src/crypto.ts) signs the 32-byte BLAKE2b digest of the UTF-8 MIME body after the first CRLF separator pair, or of `JSON.stringify(introduced)`. The signature is 128 hex characters. [Quince tests](../../test/crypto.test.ts) capture current behavior. A future mail protocol decision can change the signed bytes.
- **Exclusions.** Hypercore tree hashing, storage, sealed box helpers and unrelated sodium operations are outside the retained mail and networking paths.
