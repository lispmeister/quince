---
id: qui-tgwk
status: closed
deps: [qui-0qf3]
links: []
created: 2026-12-24T14:54:09Z
type: task
priority: 1
assignee: lispmeister
---
# M12 · Preserve metadata and implement indexed mailbox queries

Add typed threaded submission, strict field validation, historical metadata, parsed views, search and rebuildable index.

## Acceptance Criteria

Verify the PR-review thread, seven negative filters, combined queries, paging, index rebuild, signed byte equality.


## Notes

**2026-12-24T15:26:22Z**

The two-agent PR review exercise passed across native processes. Seven negative filters, ancestor matching, query decoding, index rebuild, signed byte equality, QFILE progress and unknown historical Q1 metadata are covered. Reproduced legacy reference defects with a synthetic MIME fixture. Entries appended to the porting log.

**2026-12-24T15:32:12Z**

Integrated on 32fd8df with the other M12 and M13 changes. Blood 0.0.22 check and lint clean. 49/49 mail, store and agent tests passed on VM and native. Release binary passed all eight interop/agent/verify.mjs scenarios and the Python SMTP, POP3, queue and SSE workflow. interop/mail/run.sh passed six codec checks, 116 store calls, 167 transfer calls and seven delivery tests. Older Q1 and pre-Q1 records retain their original bytes and report null receipt time and verification. The decoded index is optional and rebuildable.
