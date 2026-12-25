---
id: qui-6mu9
status: closed
deps: []
links: []
created: 2026-12-25T14:05:17Z
type: bug
priority: 2
assignee: lispmeister
---
# Check native runtime compatibility when provisioning an external Linux peer

Blood 0.0.23 on workstation links cfgetispeed and cfgetospeed at GLIBC_2.42. A checksum-verified Ubuntu 24.04 x86-64 VM with glibc 2.39 rejected both binaries at startup.

## Acceptance Criteria

Demonstrate a compatible build on the VM, require startup checks in the documented procedure before sending test data, and log the cause and resolution.


## Notes

**2026-12-25T14:16:10Z**

Blood 0.0.23 linked with an Ubuntu 24.04 system root for the x86-64 VM. Both checksums matched after transfer. Both programs loaded on glibc 2.39. The relay pool, public bootstrap, public delivery and direct 20 MiB round trip passed. Added preflight and startup checks to README.md. No VM library changes.
