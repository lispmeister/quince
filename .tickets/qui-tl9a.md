---
id: qui-tl9a
status: closed
deps: []
links: []
created: 2026-12-24T12:56:02Z
type: bug
priority: 3
assignee: lispmeister
---
# Fail release smoke verification when queue inspection fails

Review qui-a53p, finding 19 at 44303ab. 44303ab release/smoke.sh:89,128

A failed queue read can pass both empty-queue assertions. With one empty .msg file in a temporary queue, the queue command returned 1 and no stdout. The shell's -z test still succeeded with errexit enabled. Capture output in a standalone assignment and require success before checking emptiness.

## Acceptance Criteria

Both empty-queue assertions require command success. Reproduce the CLI error path and retain successful smoke coverage.


## Notes

**2026-12-24T12:59:40Z**

Separated both CLI calls from the emptiness assertions to propagate nonzero status. A Linux release archive passed direct and supervised delivery smoke tests. In a private copy I placed an empty 32-hex-ID .msg record in Alice’s queue immediately before each check in turn. Both runs now failed at the affected read, including the second phase after the direct phase passed.
