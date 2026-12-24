import { spawnSync } from 'node:child_process'
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// The largest public fixtures exceed 64 KiB with framing. Use regular files
// for both directions so progress never depends on draining a full pipe.
export function runFixture(adapter, mode, input) {
  const timeout = 10000
  if (input.length < 65536) return spawnSync(adapter, [mode], { input, timeout })

  const dir = mkdtempSync(join(tmpdir(), 'quince-adapter-'))
  const source = join(dir, 'input')
  const target = join(dir, 'output')
  const streams = []
  try {
    writeFileSync(source, input)
    streams.push(openSync(source, 'r'))
    streams.push(openSync(target, 'wx'))
    const result = spawnSync(adapter, [mode], { stdio: [...streams, 'pipe'], timeout })
    result.stdout = readFileSync(target)
    return result
  } finally {
    for (const fd of streams) closeSync(fd)
    rmSync(dir, { recursive: true, force: true })
  }
}
