# Quince local storage

The `quince_store` package accepts an explicit account directory. On Linux and macOS it creates missing components with mode 0700, opens each component without following symlinks, and requires the account and its storage directories to be private and owned by the effective user. Regular files must be owned by that user, have mode 0600 and have one link. Use a separate directory for each account.

The public APIs return `false` or `.None` on failure. They acquire an exclusive directory lock for each operation. Lock acquisition tries up to 100 times with 2 ms pauses. A caller with a deadline must also account for filesystem latency. New files are written and synced under a temporary name, then linked without overwriting existing names. Updates use an atomic rename. Directory changes are synced before success.

| Location | Data and API |
|---|---|
| `id`, `id_pub` | `identity` returns the 32-byte seed in a caller-supplied array. These files contain the hex sodium secret key and public key. The derived public key must agree with both stored copies. Only two absent files permit creation. A partial or invalid pair requires explicit recovery. Wipe the seed after use. |
| `agent_token` | `agent_token` creates or reads an independent 32-byte random credential as 64 hex characters. Protect it like the identity. |
| `config.json` | The CLI validates the private account settings before atomic replacement. Aliases resolve to canonical public keys. Authorization always uses the contact list. |
| `service.lock`, `delivery*.lock` | Independent advisory locks exclude a second supervisor and coordinate automatic and explicit delivery. Lock files remain after kernel locks are released. |
| `contacts/` | `allow`, `disallow`, `allowed` and `contacts` manage one empty marker per canonical 64-hex public key. |
| `inbox/<id>.msg` | A 64-hex authenticated sender followed by the exact MIME bytes. The delivery layer authenticates the message and checks the contact list before `incoming`. The result is `.Some(true)` on first receipt, `.Some(false)` for the same sender and identical bytes, or `.None` on conflict or failure. Use `inbox`, `read` and `remove` with bare Quince message IDs. |
| `queue/<id>.msg` | A 64-hex recipient, 64-bit little-endian attempt count and next UNIX millisecond deadline, then MIME bytes. Generate a bare ID with `random_id` before composing. Call `enqueue` before sending. `due` returns eligible messages or all pending messages at `std.u64.MAX`. `retry` doubles the delay from one second to a five-minute cap. |
| `sent/<id>.msg` | `sent` moves the queued file here after positive acknowledgement. Pending jobs persist across restarts until acknowledged. A crash between remote acceptance and local acknowledgement may retry a message. The receiver checks duplicates while its copy remains in the inbox. |

Run `blood test quince_store --engine vm` and `blood test quince_store --engine native` from the Quince workspace. For actual filesystem behavior, build `store_adapter.main` and pass the binary path to `node interop/store/verify.mjs`. Its cases run in disposable directories and restart the adapter for each operation.
