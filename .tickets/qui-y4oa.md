---
id: qui-y4oa
status: closed
deps: []
links: []
created: 2026-12-24T07:58:47Z
type: task
priority: 2
assignee: lispmeister
---
# Set up Blood on Linux and verify the compiler skill

Install Blood from anomalyco/blood, read the skill and check a temporary package.


## Notes

**2026-12-24T07:59:51Z**

Verified the SHA-256 of anomalyco/blood v0.0.19 for Linux x86-64. Installed the release under ~/.local/blood and linked the CLI and bundled skill into ~/.local/bin and ~/.agents/skills. Read the skill. A temporary package passed blood test, blood test --engine native, blood check, blood lint and blood build. The resulting executable ran successfully. Verified blood --version in a fresh login shell.
