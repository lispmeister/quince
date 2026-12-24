---
id: qui-38wa
status: closed
deps: []
links: []
created: 2026-12-24T13:07:22Z
type: bug
priority: 2
assignee: lispmeister
---
# Give each persistent relay pair a full session timeout

Follow-up to qui-yxgi. app/network.blood starts the relay-serve deadline before waiting for either control. A pair starting shortly before the listener timeout inherits too little time to complete mail delivery.

## Acceptance Criteria

Renew the persistent session budget after accepting the first control, keep a finite pairing deadline, preserve absolute deadlines for one-shot callers and cover the late-arrival case.


## Notes

**2026-12-24T13:08:33Z**

Reproduced with isolated mixed peers, B first then A 750 ms after B's offer. A single 500 ms deadline returned exit 10. Resetting the session budget to two seconds at first authenticated accept allowed both peers and relay to finish in 790 ms. Adding a fixture with larger margins.

**2026-12-24T13:09:34Z**

Added serve_live_with_timeout with an absolute accept deadline and finite session duration measured once at first authenticated accept. Zero preserves serve_live semantics. Mixed suite 18/18 with one-shot exit 10 at 1.01 s and both clients verifying encrypted payloads at 1.30 s despite the 1 s listener deadline. Final isolated libudx, hyperdht and blind_relay tests passed 74/74 on both VM and native. blood check, blood lint and native adapter builds passed.

**2026-12-24T13:12:22Z**

The CLI now supplies a 60-second session duration for relay-serve. The one-shot command keeps its absolute deadline. Native and JavaScript relay routes passed the local namespace lab.
