---
id: qui-br7u
status: closed
deps: []
links: []
created: 2026-12-24T11:01:34Z
type: task
priority: 1
assignee: lispmeister
---
# Maintain the porting bug log

Append confirmed bugs and JS reference issues observed while implementing Plan 001 to BUGS-FOUND-DURING-PORTING.log. Include previous findings supported by evidence.

## Acceptance Criteria

Track component, version or path, reproduction, effect and status for each issue without rewriting prior entries. Record the append-only convention for subsequent work.


## Notes

**2026-12-24T11:02:34Z**

Recorded earlier encoding, RPC, HyperDHT, SMTP and signature findings with reproducible cases or reference code paths. Added append-only guidance to AGENTS.md.

**2026-12-24T11:10:13Z**

Appended further confirmed HyperDHT header, JS identity replacement, queue/index errors, SMTP SIZE and POP3 authentication and framing issues. Appended date fixture path correction.

**2026-12-24T11:14:18Z**

Added the native invalid-command identity creation bug and regression test under qui-svlw.

**2026-12-24T11:24:02Z**

Appended both pre-fix macOS observations and verified resolution of the UDP probe race on both platforms. This establishes the log and preserves the standing rule in AGENTS.md to append future issues.
