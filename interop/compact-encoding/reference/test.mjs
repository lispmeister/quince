import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const checkout = process.argv[2]
assert(checkout, 'Usage: node test.mjs CHECKOUT')
const cli = fileURLToPath(new URL('./uint.mjs', import.meta.url))
const fixture = readFileSync(new URL('./uint.json', import.meta.url), 'utf8')
const { vectors } = JSON.parse(fixture)

function run(command, input, count) {
  const args = [cli, command, checkout]
  if (count !== undefined) args.push(String(count))
  return spawnSync(process.execPath, args, { input, encoding: 'utf8' })
}

test('reproduce the committed fixture from upstream', () => {
  const result = run('generate')
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout, fixture)
  assert.deepEqual(vectors[0], {
    name: 'handover',
    values: [42, 4200, 9007199254740991],
    offsets: [1, 4, 13],
    hex: '2afd6810ffffffffffffff1f00'
  })
})

for (const { name, values, offsets, hex } of vectors) {
  test('decode ' + name, () => {
    const bytes = Buffer.from(hex, 'hex')
    const result = run('decode', bytes, values.length)
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(JSON.parse(result.stdout), { values, offsets })
    for (let length = 0; length < bytes.length; length++) {
      const truncated = run('decode', bytes.subarray(0, length), values.length)
      assert.notEqual(truncated.status, 0)
      assert.match(truncated.stderr, /Out of bounds/)
    }
  })
}

test('reject extra input and numbers beyond the fixture domain', () => {
  for (const [hex, message] of [
    ['2a00', /Trailing bytes/],
    ['ff0000000000002000', /safe integer range/]
  ]) {
    const result = run('decode', Buffer.from(hex, 'hex'), 1)
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, message)
  }
})
