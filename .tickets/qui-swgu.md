---
id: qui-swgu
status: closed
deps: []
links: []
created: 2026-12-24T12:56:01Z
type: bug
priority: 2
assignee: lispmeister
---
# Bind POP3 retrieval and deletion to the original message

Review qui-a53p, finding 04 at 44303ab. 44303ab agent/pop3.blood:24–26,81,98–101

A POP3 session stores only IDs and sizes. With the fixed-ID delivery fixture, mark a message using DELE, remove it independently via HTTP and deliver different signed mail with that ID. QUIT returned success and deleted the replacement. RETR also reads whichever record now has that ID. Randomly generated IDs make this rare. Compare a stable record version under the storage lock on retrieval and deletion in storage/inbox.blood.

## Acceptance Criteria

Reusing an inbox ID between DELE and QUIT must not remove or retrieve a replacement. Verify concurrent HTTP deletion.


## Notes

**2026-12-24T13:07:31Z**

New inbox publications carry a Q1 marker and a fresh 128-bit generation before the existing sender and MIME bytes. Legacy records remain readable. POP3 compares the login generation under the account lock on RETR and QUIT. An integration test holds two POP clients across HTTP DELETE and a redelivery of the exact same signed bytes and ID. Both stale operations fail and a fresh session retrieves the preserved replacement. All five agent cases and 113 store checks passed. Mail, agent and storage passed 27 tests per engine plus lint and build in an isolated workspace.
