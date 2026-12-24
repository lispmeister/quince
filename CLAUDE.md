---
description: Use Node.js and npm (not Bun). Migrated from Bare/Bun in M15 for OpenClaw compatibility.
globs: "*.ts, *.tsx, *.html, *.css, *.js, *.jsx, package.json"
alwaysApply: false
---

Use Node.js 22+ and npm (not Bun). This project was standardized on Node.js in M15 for OpenClaw compatibility.

- Use `node <file>` instead of `bun <file>`
- Use `npm test` instead of `bun test`
- Use `tsc` for building (not Bun's bundler)
- Use `npm install` instead of `bun install`
- Use `npm run <script>` instead of `bun run <script>`
- Use `npx <package> <command>` instead of `bunx <package> <command>`
- Load `.env` manually if needed (no Bun auto-loading)

## APIs
- Use `http` / `express` (or bare `node:http`) for HTTP servers.
- Use `node:sqlite` or `better-sqlite3` for SQLite.
- Use `node:fs` (`fs/promises`) for file I/O.
- Use `ws` package for WebSockets if needed.

## Testing
Use `npm test` to run tests (Jest or the project's configured test runner).
```ts#index.test.ts
import { describe, test, expect } from '@jest/globals';

test('hello world', () => {
  expect(1).toBe(1);
});
```

## Issue Tracking and Commit Messages

Use `tk` for all issue tracking as described in [AGENTS.md](AGENTS.md).
Run `tk ready`, inspect the ticket with `tk show <id>`, and run `tk start <id>` before implementation.
Reference the ticket ID in each commit and commit the relevant files in `.tickets/` with the work.
Close completed tickets with `tk close <id>`. Use `tk link` to connect related work.

## Lab Journal

Every session that changes code, specs, or design decisions **must** have a journal entry. The journal follows Howard M. Kanare's *Writing the Laboratory Notebook* principles: permanent, replicable, self-contained records.

**Starting a new entry:**
1. Copy `lab-journal/TEMPLATE.md` to `lab-journal/journal-YYYY-MM-DD.md` (append `b`, `c`, … for multiple sessions on the same day).
2. Fill in the date and session goals before you start work.
3. Add sections as the session progresses — don't backfill.

**Ending an entry:**
Fill in the footer block at the bottom:
- **Signed / Date** — always
- **Participants & Tools** — model name (from the Co-Authored-By tag in the commit), Python version, key libraries
- **Commit / Witness** — the git commit hash(es) produced in this session + ticket IDs
- **Related Specs / Tickets** — active spec versions and ticket IDs
- **Next journal entry** — next file name (or `journal-YYYY-MM-DD.md (use TEMPLATE.md)`)

**After each entry is committed:**
Update `lab-journal/index.md` — add one row to the TOC table with the date, filename, key topics, and milestone/ticket.

**Format rules (Kanare):**
- Record immediately — no reconstructing from memory hours later.
- Each entry must stand alone: enough detail that another person (or future you) could reproduce the session.
- Failures and rollbacks are as important as successes — record both.
- Link to specs, tickets, and commit hashes; don't describe what git already records.


## Landing the Plane (Session Completion)

**When ending a work session**, you MUST complete ALL steps below. Work is NOT complete until `git push` succeeds.

**MANDATORY WORKFLOW:**

1. **File issues for remaining work** - Create issues for anything that needs follow-up
2. **Run quality gates** (if code changed) - Tests, linters, builds
3. **Update issue status** - Close finished work, update in-progress items
4. **PUSH TO REMOTE** - This is MANDATORY:
   ```bash
   git pull --rebase
   git push
   git status  # MUST show "up to date with origin"
   ```
5. **Clean up** - Clear stashes, prune remote branches
6. **Verify** - All changes committed AND pushed
7. **Hand off** - Provide context for next session

**CRITICAL RULES:**
- Work is NOT complete until `git push` succeeds
- NEVER stop before pushing - that leaves work stranded locally
- NEVER say "ready to push when you are" - YOU must push
- If push fails, resolve and retry until it succeeds
