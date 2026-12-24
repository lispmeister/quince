---
id: qui-ui35
status: closed
deps: []
links: []
created: 2026-12-24T12:56:01Z
type: bug
priority: 2
assignee: lispmeister
---
# Prevent interrupted publication from leaving unusable accounts

Review qui-a53p, finding 11 at 44303ab. 44303ab storage/files.blood:6–12,120–126

A stop between linking a new record and unlinking its temporary name can leave two links to one inode. Simulated that disk state on a valid delivery using a same-directory .tmp-<nonce> link. The inbox listing failed and the new message could not be read. Removing the temporary link restored both messages. The queue uses the same listing checks in storage/inbox.blood:15–26. Use atomic no-replace publication or narrowly recover matching internal temp links under lock. Retain the general hard-link checks. No real power failure was induced.

## Acceptance Criteria

Publish records atomically or safely recover matching internal links after interruption. Preserve hard-link refusal and test interruption.


## Notes

**2026-12-24T13:12:22Z**

Under lock, repair a second link only for an exact private temporary name and the same inode. Simulated interrupted inbox and queue publication recover. Foreign hard links remain rejected. The initial repair scan shared an exhausted directory cursor, so it now opens a fresh descriptor.
