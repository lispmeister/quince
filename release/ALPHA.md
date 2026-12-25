# Quince 0.2.0-alpha.1

This is an internal test checkpoint. The feature set is frozen at
[Plan 002](../QUINCE-BLOOD-PLAN-002.md). During the freeze, changes are
limited to reproducible fixes, regression coverage, documentation and
release verification. Keep the existing mail formats, QFILE negotiation,
mutual grants, public HyperDHT compatibility and offline defaults.

Use fresh private accounts and synthetic content. The native application
cannot open legacy accounts. Paid email stays on the backlog. Grok Bot
remains a proposal. No standing relay or new bootstrap service is needed.

## Test a candidate

Use the [local installer](README.md#install-from-a-local-artifact) with
the candidate archive and matching checksum. Record the platform, commit
and Blood version from `quince/MANIFEST.txt`. A tag or archive name alone
cannot identify the binary. Retain the previous binary for rollback.
Use a separate test directory and never point a test build at real mail.

Start with the [local two-account example](../README.md#send-to-a-second-account-on-loopback).
For an ordinary desktop client, configure SMTP submission on 127.0.0.1:2525
and POP3 on 127.0.0.1:1110 with the configured username and the account
token as the password. Both services use plaintext on loopback. Assign
distinct ports if a second account runs on the same host. Leave messages
on the server until the deletion test. Keep credentials out of screenshots.

| Exercise | Evidence to record |
| --- | --- |
| Send, reply and search in both directions. | One copy per recipient, correct thread and stable POP3 UIDLs across reconnections. |
| Take one mailbox offline, enqueue another message and restore it. | The queued message eventually reaches the recipient once. Record time to delivery. |
| Stage a synthetic file using the [file guide](../docs/native-files.md), restart mid-transfer and exchange another message. | A small signed offer, continued verified progress, unchanged file digest and receipts on both hosts. |
| Revoke and restore a grant during a second transfer. | No publication while blocked. The approved transfer resumes from its checkpoint. |
| Introduce a third account, reject the introduction, then explicitly approve a fresh one. | An unapproved account has no mail or file access. Approval follows the [peer guide](../docs/native-peers.md). |
| Delete a retrieved message and reconnect. | POP3 deletion commits on QUIT. An abandoned session leaves it available. |

Use the [Blood test suite](../e2e/README.md) to reproduce a failure
independently of the desktop client. Keep public tests opt-in. The
[relay runbook](../REGRESSION-TEST-RELAY-SETUP.md) covers external UDP,
route counts and teardown. A direct pass alone cannot establish fallback.

## Record a failure

Open a branch ticket with the candidate identifier, OS and client version,
route, file size, expected and actual behavior, and the shortest repeatable
sequence. Include counts and elapsed times. Remove keys, addresses, tokens,
paths to private data and message contents. Record confirmed issues and
their resolutions in the [porting log](../BUGS-FOUND-DURING-PORTING.log).
Stop using the candidate if a test loses data, publishes an unverified file
or delivers to an unapproved account. Preserve the isolated test state
locally for diagnosis.

## Limits

Public registrations can remain cached until expiry. Direct reachability
depends on the two networks. File retrieval needs the source online.
A residential relay can introduce long pauses. These tests use IPv4.
See [integration measurements](../docs/integration-results.md).

Production use and sensitive mail remain outside this checkpoint. Blood
is pre-alpha, local storage is plaintext and an independent security
assessment is outstanding. Supply a reviewer with the exact source
revision, ten dependency pins, compiler version, [protocol and storage
guides](../app/README.md), [prior review dispositions](../docs/code-review-dfe4a5a.md)
and sanitized regression evidence. Record the reviewer, scope, findings,
fixes and retest outcome separately from functional acceptance.
