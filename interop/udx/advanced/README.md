# Multiplexed UDX under changing conditions

Run the following from the Quince workspace with the locked JavaScript dependencies installed.

```sh
blood test libudx --engine vm
blood test libudx --engine native
blood build udx_advanced.main -o /tmp/quince-udx-advanced
node interop/udx/advanced/verify.mjs /tmp/quince-udx-advanced
```

The native Blood endpoint multiplexes two streams on one IPv4 loopback UDP socket. A locked udx-native 1.19.2 JavaScript peer transfers 786,432 bytes per direction per stream. The fixture drops each first outbound DATA packet, changes forwarding delay between 1, 7 and 2 ms and drops datagrams exceeding a simulated 1,264-byte IPv4 path MTU. This cap includes IP and UDP headers.

Halfway through stream 101, the JavaScript peer switches sockets using `changeRemote` and echoes a fresh UDX MESSAGE challenge from its new address. The Blood sender checks that response before resuming on the new path, which allows larger packets. Stream 102 stays on the capped path. Success requires backpressure, loss recovery, matching bytes, path adaptation and graceful termination. Timings and probe counts vary with OS scheduling.

Live UDP runs in the native executable. Both the VM and native unit suites replay captured JavaScript frames and exercise the same deterministic congestion, reordering, MTU and migration logic. See [the library notes](../../../deps/libudx/BLOOD.md) for algorithm differences from the C reference and the migration preconditions.
