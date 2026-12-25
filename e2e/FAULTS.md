# Delivery and file recovery tests

[Build the two Blood executables](README.md) and run these commands from the repository root. Each run creates fresh accounts under a temporary home. Connections stay on loopback. The tests use a private bootstrap and manual endpoints, so they need no public HyperDHT access.

## Crash, replay and concurrency

```sh
./quince-e2e ./quince --faults
```

Allow about 512 MiB of temporary space. The driver starts a 64 MiB pull and sends SIGKILL to the actual sender and receiver after observing verified data. It requires both signal exits, a private interrupted checkpoint and no published file. After a duplicate mail delivery it overwrites the first verified byte. New processes must repair the damage, finish the transfer, verify every block and clear both peers’ temporary data.

The two lost acknowledgement cases reconstruct durable state. The driver moves the original signed job from sent back to pending, then sends it over a new connection. It checks the original inbox file and partial progress. After a successful file delivery it restores the receiver’s pending receipt and digest table while the sender has already discarded its snapshot. A second receipt exchange must leave the published file unchanged. These cases test retries across real sockets. They do not drop packets in transit.

Three more supervisors exchange distinct 24 MiB files in a ring. All use the same basename. At least two receivers must show active partial data in consecutive polls. Each recipient must get one mail and one file with the expected bytes. All six transfer records must have completed receipts and no remaining partials or digest tables.

## Disk exhaustion on Linux

```sh
unshare --user --map-root-user --mount --pid --fork --mount-proc --kill-child \
  "$PWD/quince-e2e" "$PWD/quince" --disk-full
```

This requires unprivileged user namespaces and the Linux `unshare`, `mount` and `umount` commands. The driver checks PID 1 and a single mapped UID before mounting a 4 MiB tmpfs on one disposable account. The mount vanishes when its namespace exits, even on failure.

Staging a 2 MiB file and its snapshot must fail without reserving a transfer or leaving a queued job. Receiving a 3 MiB file must stop after partial progress. One refused transfer diagnostic is expected. A separate write on that tmpfs must report `ENOSPC`. The driver frees space, resumes, checks every byte, removes the publication, then stages and cancels a fresh job to verify storage reuse and cleanup.

## Sustained loopback delivery

```sh
./quince-e2e ./quince --soak 25
./quince-e2e ./quince --soak 86400
./quince-e2e ./quince --soak 259200
```

Choose one duration in seconds from 1 through 259200. The examples request a short smoke run, 24 hours and 72 hours. The same seed and two supervisors stay up throughout. Each round tests signed delivery and queue completion in both directions. The first round and every tenth round after it include a 1 MiB plus 13 byte file in each direction. The driver checks matching receipts, bytes and cleanup, then removes the delivered fixtures. Normal account history remains until the temporary home is cleaned up.

Rounds start about once a minute, or every two seconds for runs shorter than ten minutes. The driver reports progress after the first round and every ten rounds. A process exit, timeout, duplicate delivery, wrong bytes or missing receipt fails the run. Allow extra time for setup, the final round and orderly shutdown. A short run checks the harness and delivery path. Record long runs separately with the requested duration, counts and exit status.
