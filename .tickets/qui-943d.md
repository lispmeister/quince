---
id: qui-943d
status: closed
deps: []
links: []
created: 2026-12-24T12:56:02Z
type: bug
priority: 3
assignee: lispmeister
---
# Bind native release metadata to the executable build

Review qui-a53p, finding 15 at 44303ab. 44303ab release/package.sh:14–21,58–78

From a clean checkout of 44303ab, package the prior 3aee6a6 executable. The new manifest declares clean 44303ab sources with exactly the old binary digest. The script checks architecture but reads source and compiler details from the packaging environment. A stale local build can be mislabeled. Bind a build-time manifest to the executable digest or build from the selected revision during packaging. The CI jobs built fresh executables. This was reproduced with a separate local test archive.

## Acceptance Criteria

Prevent accidental packaging of a stale or unrelated binary under the current commit. Check both local and CI paths.


## Notes

**2026-12-24T13:00:00Z**

Added release/build.sh PATH, build-time PATH.build receipt, identical CI and local packaging paths and a CI regression rejecting a modified executable. The receipt covers the revision, source digest, clean/modified state, index and actual dependency pins, Blood and library hashes, Clang version, platform and executable digest. Checked inputs before and after compilation and recomputed them against the staged binary at packaging. In a private Linux x86-64 checkout with Blood 0.0.22, missing receipt, a substituted native executable, stale commit, changed Blood source and modified binary all failed before producing an archive. The Linux CI packaging commands passed locally. Archive manifest matched the receipt, archive bytes matched a repeat package, and the same executable passed the CLI and release smoke tests. macOS and remote CI were not run.
