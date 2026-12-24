---
id: qui-a53p
status: closed
deps: []
links: []
created: 2026-12-24T12:39:04Z
type: task
priority: 1
assignee: lispmeister
---
# Review the complete Blood port and report defects

Independently review all code introduced by the native rewrite through 44303ab including the ten Blood submodule ports, integration tests, CI and release scripts. Record confirmed issues in the porting log.

## Acceptance Criteria

At least three independent reviewers. Validate and report actionable findings with severity, code locations, concrete impact and verification limits. Leave implementation changes to follow-up work.


## Notes

**2026-12-24T12:47:51Z**

## Review of 44303ab

**Recommendation.** Address the four P1 defects before distributing this build more widely. Start with queue access and worker ownership, then verify the SMTP storage boundary and UDX retry accounting. Add the failing scenarios as regression tests. Closing this review records its completion. All findings remain unresolved.

The scope covers the changes since master at 928495a, including the native application, ten pinned library ports, test adapters, installer, release scripts and workflows. Five independent reviewers contributed alongside the coordinating review. Four completed their passes. The transport reviewer supplied reproduced findings before its session ended early. A separate reviewer covered libudx. The review concerns the new code and uses the original JS and C implementations as references.

The links below lead to reproduction details, implementation lines and suggested corrections in the [append-only porting log](../BUGS-FOUND-DURING-PORTING.log#L205).

### High priority

| Evidence | Impact | Correction |
|---|---|---|
| [01](../BUGS-FOUND-DURING-PORTING.log#L205) | A valid queue backlog can shut down the entire account. A 526 MiB queue took 423 ms to list and blocked other operations past their lock budget. | Read metadata in short transactions, fetch one body at a time and retry transient lock contention. |
| [02](../BUGS-FOUND-DURING-PORTING.log#L215) | Workers outliving a crashed supervisor can duplicate deliveries and withdraw a new registration. | Preserve exclusive ownership until the last worker finishes. |
| [03](../BUGS-FOUND-DURING-PORTING.log#L226) | A missing QUIT response or final transport ACK requeues mail after a positive storage response. | Keep the accepted DATA result independent of shutdown. |
| [16](../BUGS-FOUND-DURING-PORTING.log#L333) | An uninterrupted 22-byte delivery ends in a UDX reset because staggered selective ACKs spend a shared retry budget. | Track failed rounds per gap. Retest staggered ACKs without packet loss. |

### Medium priority

| Evidence | Impact |
|---|---|
| [04](../BUGS-FOUND-DURING-PORTING.log#L236) | POP3 QUIT can delete a replacement delivered under a reused message ID. |
| [05](../BUGS-FOUND-DURING-PORTING.log#L244) | A standard JavaScript keepalive interrupts backpressured native SMTP delivery. |
| [06](../BUGS-FOUND-DURING-PORTING.log#L253) | Losing the direct handshake reply requires a new connection despite retries. This is a [documented limitation](qui-h0qy.md). |
| [07](../BUGS-FOUND-DURING-PORTING.log#L261) | An expired route returning a null response prevents failover to a healthy seed. |
| [08](../BUGS-FOUND-DURING-PORTING.log#L269) | An abandoned relay control can occupy the sole pair or receive a stale pairing confirmation. |
| [09](../BUGS-FOUND-DURING-PORTING.log#L278) | POP3 can change signed bytes, report the wrong size and cause the downloaded signature check to fail. |
| [10](../BUGS-FOUND-DURING-PORTING.log#L287) | A long unwrapped text line makes delivered messages unreadable in some POP3 clients. |
| [11](../BUGS-FOUND-DURING-PORTING.log#L294) | Interrupted hard-link publication can make a mailbox or queue unlistable. The intermediate disk state was simulated. |
| [12](../BUGS-FOUND-DURING-PORTING.log#L304) | Terminal interrupt can leave a stale DHT registration after a successful exit. |
| [13](../BUGS-FOUND-DURING-PORTING.log#L311) | Duplicate aliases silently select the last key and an unrecognized relay field is ignored. |
| [17](../BUGS-FOUND-DURING-PORTING.log#L343) | Relay teardown can overtake a delayed final ACK, disconnecting a peer after the relay reports success. |
| [18](../BUGS-FOUND-DURING-PORTING.log#L351) | Migration can send an old stream ID to a new endpoint in an already queued ACK. |

### Lower priority

| Evidence | Impact |
|---|---|
| [14](../BUGS-FOUND-DURING-PORTING.log#L318) | The HTTP summary drops folded subject continuations. |
| [15](../BUGS-FOUND-DURING-PORTING.log#L324) | Local packaging can label a stale binary with the current source revision. The CI path builds a fresh executable. |
| [19](../BUGS-FOUND-DURING-PORTING.log#L360) | A failed queue command can pass the installation smoke test. |
| [20](../BUGS-FOUND-DURING-PORTING.log#L372) | A symlink in TMPDIR breaks four of the five CLI cases. |

### Verification

Linux x86-64, Blood 0.0.22. The coordinating run passed 248/248 tests on the VM and 248/248 on the native engine, check, lint, release compilation, service, CLI, local agent, encrypted delivery and installer smoke checks. The reviewers also exercised 109 storage checks, 73 compact-encoding comparisons, 799 utility fixtures and selected crypto, Noise, DHT, UDX and relay cases. Additional in-memory UDX tests reproduced findings 16 and 18 on both engines. Negative observations came from targeted tests outside the normal green suites. Reproduction fixtures were temporary.

Tests used synthetic mail and disposable accounts. No public DHT, production keys, macOS rerun or actual power interruption was involved. Cryptographic coverage was limited to implementation behavior and interoperability. Independent security review is still outstanding. No implementation or submodule changes were made.

**2026-12-24T13:12:22Z**

Resolved findings 01 through 20 in order in qui-5mr4, qui-a48z, qui-fh34, qui-swgu, qui-ow0t, qui-kakn, qui-y6rt, qui-yxgi, qui-x623, qui-ulkh, qui-ui35, qui-ram5, qui-66yk, qui-zhbz, qui-943d, qui-monf, qui-i8c0, qui-poix, qui-tl9a, qui-7cte. Follow-up qui-38wa covers late persistent relay arrivals. See the dated resolutions in BUGS-FOUND-DURING-PORTING.log and the individual tickets for test evidence.
