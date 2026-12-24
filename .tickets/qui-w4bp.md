---
id: qui-w4bp
status: closed
deps: [qui-o5p5, qui-2uj2]
links: []
created: 2026-12-24T14:54:09Z
type: task
priority: 1
assignee: lispmeister
---
# M14 · Verify feature-complete packages

Repeat Plan 002 §8 including interoperability, isolated gateways, packaging and cross-platform checks.

## Acceptance Criteria

Record pins, results and limitations with tested revisions.


## Notes

**2026-12-24T15:51:39Z**

Clean recursive Linux clone of 101ea34, compiler 0.0.22, branch ancestry matched for all ten tracked pins. Both engines passed 279/279, check and lint clean. All interop and five isolated gateways passed. File SHA-256 verified after direct 1 GiB and relay to direct 256 MiB restarts. Two package passes from the same executable matched. Installed smoke and corruption rejection passed.

**2026-12-24T15:57:11Z**

Commit 101ea343e75151302e72c6709b3543d69a12333d passed GitHub Actions run 51617347829 on both Linux x86-64 and macOS ARM64. Hosted Linux skipped namespaces. Five local gateway scenarios passed. Downloaded both artifacts, verified archive checksum, contents, executable, source digest and every pin. Retested the CI Linux archive without JavaScript. Repeated packaging of one build was identical. See docs/native-acceptance.md for exact revisions, limits and results.
