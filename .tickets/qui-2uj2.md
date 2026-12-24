---
id: qui-2uj2
status: closed
deps: [qui-9tuc, qui-tgwk, qui-yrgp, qui-zdy8, qui-832d, qui-0oq7, qui-h1c7]
links: []
created: 2026-12-24T14:54:09Z
type: task
priority: 1
assignee: lispmeister
---
# M14 · Publish native guides and validate a clean install

Update README, setup, CLI, configuration and guides, verify a clean user journey.

## Acceptance Criteria

Exercise native installation, mail, peers, files, intro and failure handling following the guides.


## Notes

**2026-12-24T15:42:40Z**

Made the native README the primary entry point. Preserved the original reference guide separately. Added a packaged offline config, backup and restore, private seed, mail and file recovery instructions. Expanded installed smoke checks for example config, grants, revocation, search, signed delivery, separate file receipt and restart.

**2026-12-24T15:44:36Z**

Built and installed a clean 101ea34 Linux archive. Passed extended smoke without JavaScript, 3-account approval, directory outage, manual and supervised routes, 64 MiB restart, 9 agent scenarios and 4 workflows from the installed executable. Independently restored the complete account and checked key, token, alias, mail and file state, revocation and cancellation.
