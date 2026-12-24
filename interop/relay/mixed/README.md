# Mixed blind-relay tests

Build `blood build relay_mixed.main -o /tmp/relay-mixed` in the Quince workspace and run `node interop/relay/mixed/verify.mjs /tmp/relay-mixed` with the locked npm packages installed.

The fixtures use public test keys and a fixed token. An explicit pipe carries the two opaque Noise IK flights between endpoints, including the authenticated relay offer. The peers independently establish encrypted HyperDHT control sessions, pair through Protomux and blind-relay, and open their data streams on those same UDP mappings. Each side verifies 12 encrypted records containing 393,228 bytes in total. JS peers use HyperDHT's NoiseWrap, blind-relay Client and SecretStream with the original Noise state, matching HyperDHT's paired-stream handoff. The JS relay uses the unmodified blind-relay Server and UDX relayTo. A local bootstrap node supplies FIND_PEER for JS clients connecting to that server. All UDP addresses are loopback.

The tests cover native peers through a JS relay, JS peers through a native relay, both mixed directions and an all-native control. The native relay uses one listener per peer and handles one pair per invocation. Additional cases exercise interleaved protocol channels in reversed order, mismatched tokens, unpair while active or waiting, and packets arriving from an unrelated endpoint or for an unrelated ID. Discovery and automatic route selection are exercised separately.

Staggered connections cover both listener orders and control EOF with an outstanding PAIR. Loopback UDP proxies drop two consecutive handshake replies, delay the final data acknowledgment by 25 ms, and suppress client control resets to exercise the cleanup deadline. Each successful transfer must still verify every record on both peers.

The deadline fixtures use a one-second initial wait. A one-shot relay must time out with only one control connected. The timed service gives the first accepted control five seconds to complete its session. Its second client deliberately connects after the original one-second deadline.
