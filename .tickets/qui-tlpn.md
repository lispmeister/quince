---
id: qui-tlpn
status: closed
deps: []
links: []
created: 2026-12-24T10:51:18Z
type: task
priority: 1
assignee: lispmeister
---
# M10 — Persist Quince identities, contacts, inbox and outgoing mail

Implement private local storage in Blood, durable inbound acceptance, whitelist and identity persistence, outgoing queues, delivery retry scheduling and sent mail.

## Acceptance Criteria

Test identity restart, rejection of corrupt or unsafe keys, storage failures, duplicate delivery, retries across restart, successful sent transition, inbox isolation and private file modes.


## Notes

**2026-12-24T11:06:41Z**

Implemented storage/ and interop/store/ in Quince. Private synced records, verified persisted Ed25519 pair, independent agent token and contact markers, sender-bound duplicate handling, durable retry scheduling and sent transitions. In an isolated workspace with Blood 0.0.22, blood check --all-errors and lint clean, all four tests pass VM, native and native release. Building store_adapter.main in debug and release and running node interop/store/verify.mjs <binary> passed 109 checks in each configuration on Linux. An externally held exclusive account-directory lock caused a clean failure after 209 ms without writes. See storage/README.md for recovery and duplicate semantics. Ready for integration.

**2026-12-24T11:10:13Z**

Integrated native application with persistent identities, agent tokens and allowed keys, synced inbox and outgoing records. 109 storage checks, retry after restart and the release agent integration passed locally on Linux x86-64.
