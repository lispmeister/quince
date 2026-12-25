---
id: qui-nojo
status: closed
deps: []
links: []
created: 2026-12-25T08:02:31Z
type: task
priority: 2
assignee: lispmeister
---
# Run and document the cross-network integration matrix

Exercise the new modes from clean builds on Linux x86-64, ARM64 and disposable public peers. Integrate CI and documentation.

## Acceptance Criteria

Record per-track results, keep public runs opt in, verify mixed native builds and hosted VM cleanup.


## Notes

**2026-12-25T08:27:01Z**

Blood v0.0.22 is the latest release. Both engines passed all 291 tests, plus check and lint. Linux x86-64 ran the private, full disk, relay-pool, fault, NAT, outage, direct public and client-pair modes. Linux ARM64 on relay-host passed 64 MiB restart, relay-pool and faults plus live direct and private relay pairing. Separate versions of Quince and separate compilers (0.0.21 paired with 0.0.22) both passed 20 MiB private trials. Public VM cleanup verified. The Linux and macOS CI matrix covers the new offline modes. Public access remains opt-in. The 24-hour loopback soak started as user unit quince-soak-35a6 on the range build before the startup-lock fix. Long-run outcome and local macOS verification are not claimed. See docs/integration-results.md.
