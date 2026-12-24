import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const commit = '3e126b262d07aee3c887668e175291d8ca1b50cb'
const [command, checkout, count, ...extra] = process.argv.slice(2)
const generating = command === 'generate' && count === undefined
const decoding = command === 'decode' && /^\d+$/.test(count) && Number.isSafeInteger(Number(count))
if (!checkout || extra.length || (!generating && !decoding)) {
  console.error('Usage: node uint.mjs generate CHECKOUT | node uint.mjs decode CHECKOUT COUNT < bytes.bin')
  process.exit(2)
}

// Never silently resolve the application dependency or a moving fork.
const git = (...args) => execFileSync('git', args, { cwd: checkout, encoding: 'utf8' }).trim()
assert.equal(git('rev-parse', 'HEAD'), commit, 'Expected compact-encoding v2.19.0')
git('diff', '--quiet', 'HEAD', '--', '*.js', 'package.json')
const { state, uint } = createRequire(import.meta.url)(resolve(checkout, 'index.js'))

function decode(buffer, count) {
  const s = state(0, buffer.length, buffer)
  const values = []
  const offsets = []
  for (let i = 0; i < count; i++) {
    const value = uint.decode(s)
    assert(Number.isSafeInteger(value), 'Outside the JavaScript safe integer range')
    values.push(value)
    offsets.push(s.start)
  }
  assert.equal(s.start, s.end, 'Trailing bytes')
  assert.throws(() => uint.decode(s), /Out of bounds/)
  return { values, offsets }
}

function vector(name, values) {
  const s = state()
  const offsets = []
  for (const n of values) {
    uint.preencode(s, n)
    offsets.push(s.end)
  }
  s.buffer = Buffer.alloc(s.end)
  for (const [i, n] of values.entries()) {
    uint.encode(s, n)
    assert.equal(s.start, offsets[i])
  }
  assert.deepEqual(decode(s.buffer, values.length), { values, offsets })
  return { name, values, offsets, hex: s.buffer.toString('hex') }
}

if (command === 'decode') {
  console.log(JSON.stringify(decode(readFileSync(0), Number(count))))
} else {
  const vectors = [
    vector('handover', [42, 4200, Number.MAX_SAFE_INTEGER]),
    vector('one-byte', [0, 1, 251, 252]),
    vector('uint16', [253, 254, 255, 256, 65534, 65535]),
    vector('uint32', [65536, 65537, 4294967294, 4294967295]),
    vector('uint64-safe', [4294967296, 4294967297, Number.MAX_SAFE_INTEGER - 1, Number.MAX_SAFE_INTEGER])
  ]
  console.log(JSON.stringify({ commit, vectors }, null, 2))
}
