---
id: qui-ow0t
status: closed
deps: []
links: []
created: 2026-12-24T12:56:01Z
type: bug
priority: 2
assignee: lispmeister
---
# Ignore encrypted keepalives during SMTP backpressure

Review qui-a53p, finding 05 at 44303ab. 44303ab delivery/delivery.blood:35–42,67–70,94–98

Stock JS HyperDHT 6.29.0 sends an empty encrypted keepalive after five seconds. Pace a 2 MiB SMTP submission to 350,000 bytes/s on loopback. The default JS peer received 1,966,080 DATA bytes before the native probe exited 4. With connectionKeepAlive disabled it received all 2,097,646 bytes and the probe exited 0. During backpressure the sender treats the empty record as an early SMTP reply. Ignore keepalives before checking SMTP sequencing and shutdown while retaining deadlines and EOF.

## Acceptance Criteria

Slow transfers accept JS keepalives without accepting early replies or ignoring EOF. Add a regression.


## Notes

**2026-12-24T13:12:22Z**

Filter empty encrypted records during backpressure and close. A JS peer receives the complete 1 MiB attachment with a keepalive. A premature nonempty response leaves the job queued.
