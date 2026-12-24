---
id: quince-cay
status: closed
deps: []
links: []
created: 2026-04-02T10:12:50+04:00
type: task
priority: 2
---
# fix run-tests.sh — replace \$BARE with \$NODE (M15 regression)

\$BARE was used by the pre-M15 Bare runtime launcher. After migration
to Node.js in M15, the variable was never set, causing exit 127 on
every CLI invocation in the integration test script.

Replace all 9 occurrences of "\$BARE" "\$QUINCE" with "\$NODE" "\$QUINCE".
All 38 integration tests now pass.

## Notes

Reconstructed from commit 9761214. The date is the commit date. Closure confirmed in the April 2 lab journal. Type and priority use tk defaults pending verification.
