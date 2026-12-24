import { after, afterEach } from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

// The production storage modules resolve HOME at import time. Import them
// dynamically after calling this helper in each isolated test process.
export function temporaryHome(): string {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'quince-test-'))
  const original = process.env.HOME
  process.env.HOME = home
  afterEach(() => fs.rmSync(path.join(home, '.quince'), { recursive: true, force: true }))
  after(() => {
    if (original === undefined) delete process.env.HOME
    else process.env.HOME = original
    fs.rmSync(home, { recursive: true, force: true })
  })
  return home
}
