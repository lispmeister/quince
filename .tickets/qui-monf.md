---
id: qui-monf
status: closed
deps: []
links: []
created: 2026-12-24T12:56:02Z
type: bug
priority: 1
assignee: lispmeister
---
# Keep UDX loss accounting independent across packet gaps

Review qui-a53p, finding 16 at 44303ab. libudx c45c02d stream.blood:268,288–300,345–347,367

After 18 single-byte writes with a 40 ms round trip, send 22 one-byte frames together. Deliver odd offsets first and even offsets 15 ms later. No data is lost. Eleven staggered selective acknowledgments trigger a DESTROY at 2050 ms even though all 22 bytes reached the reader by 2045 ms. The sender rejects the cumulative ACK at 2065 ms. Reproduced on VM and native with unchanged stream implementations. Repairs for different gaps consume one shared retry budget. Count failed rounds per outstanding gap and test reordering before a repair has had time to return.

## Acceptance Criteria

Staggered selective ACKs must not reset a valid stream before the repair RTT. Preserve a bounded timeout for unresponsive peers.


## Notes

**2026-12-24T12:58:02Z**

Moved the retry count to each outstanding packet. Confirmed the deterministic 22-packet reordering regression failed before the fix. In an isolated package copy, all 29 libudx tests passed on VM and native Blood 0.0.22, including abandoned-peer timeout and live zero-window probes. blood check and blood lint passed.
