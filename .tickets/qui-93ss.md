---
id: qui-93ss
status: closed
deps: [qui-8w1e]
links: []
created: 2026-12-24T10:26:08Z
type: task
priority: 1
assignee: lispmeister
---
# M3 — Encode HyperDHT Noise payloads

Add the pinned HyperDHT flat fork and port the versioned noisePayload codec and nested fields from lib/messages.js using compact_encoding.

## Acceptance Criteria

Check versions, flags, bounds, field bytes and cursors against the locked implementation. Verify VM, native and adapter tests.


## Notes

**2026-12-24T10:32:02Z**

Implemented in hyperdht blood-port local 6cd92e0 on upstream 4b0f909. Added the v1 NoisePayload codec with all seven optional fields, typed nested messages, unknown-version fallback and bounded Compact Encoding reads. The JS preencoder reserves only one byte each for error and firewall and truncates wider values, so the Blood encoder rejects codes above 252. Numeric fields require JS-safe integers. The fork passed blood check, blood lint and four Blood tests each on VM, native and native --release with 0.0.22. Upstream node test/messages.js passed 15 tests and 27 assertions. Built noise_payload.main in a disposable workspace. node interop/noise/payload/verify.mjs ADAPTER passed 436 checks against locked JavaScript including all 128 flag combinations, exact field bytes and cursors, unknown versions, nested version and feature bits, malformed counts and widths, and every truncation of a full payload. Ready for integration.

**2026-12-24T10:34:13Z**

Published b4f2c3e on lispmeister/hyperdht. The integrated payload adapter passed all 436 checks.
