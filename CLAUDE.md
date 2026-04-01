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

**Every piece of work MUST have a bead.** No code without a tracking issue. See [AGENTS.md](AGENTS.md) for full beads (`bd`) workflow.

### Commit message format

Every commit message MUST reference a bead ID. A `commit-msg` git hook enforces this — commits without a bead reference are rejected.

```
bd-NNN: Short description of the change

Optional longer explanation.

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
```

### Workflow

1. **Before writing code:** Create or claim a bead (`bd create` or `bd update <id> --claim`)
2. **While working:** Reference the bead ID in all commits
3. **When done:** Close the bead (`bd close <id>`)
4. **Discovered new work?** Create a linked bead before context-switching

### Enforcement

- `commit-msg` hook rejects commits without `bd-NNN` in the message
- Merge commits are exempt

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
- **Commit / Witness** — the git commit hash(es) produced in this session + bead IDs
- **Related Specs / Beads** — active spec versions and bead IDs
- **Next journal entry** — next file name (or `journal-YYYY-MM-DD.md (use TEMPLATE.md)`)

**After each entry is committed:**
Update `lab-journal/index.md` — add one row to the TOC table with the date, filename, key topics, and milestone/bead.

**Format rules (Kanare):**
- Record immediately — no reconstructing from memory hours later.
- Each entry must stand alone: enough detail that another person (or future you) could reproduce the session.
- Failures and rollbacks are as important as successes — record both.
- Link to specs, beads, and commit hashes; don't describe what git already records.
