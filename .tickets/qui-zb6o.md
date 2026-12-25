---
id: qui-zb6o
status: closed
deps: []
links: []
created: 2026-12-25T08:02:31Z
type: task
priority: 1
assignee: lispmeister
---
# Network and relay outage recovery in isolated lab

Exercise live route changes, network loss and relay interruption with verified checkpoint and delivery recovery.

## Acceptance Criteria

Linux namespace tests verify automatic retry across an outage and a changed mapping and successful receipt without duplicated mail.


## Notes

**2026-12-25T08:24:53Z**

Two isolated --outages runs passed on Linux. Killed and restarted the only relay at the same endpoint, then changed the direct sender address and conntrack zone. Both 96 MiB transfers resumed without manual retries, with unchanged message, stable ID, matched bytes and a receipt. Fixed the address change leaking into the next fixture. --nat also passed on a two-slot blocked path with a 256 MiB relay-to-direct transfer.
