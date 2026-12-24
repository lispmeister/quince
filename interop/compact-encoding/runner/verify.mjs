import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const [checkout, adapter] = process.argv.slice(2)
assert(checkout && adapter, 'Usage: node verify.mjs REFERENCE_CHECKOUT BLOOD_ADAPTER')
const js = fileURLToPath(new URL('../reference/uint.mjs', import.meta.url))

function run([program, ...args], input, reject = false) {
  const result = spawnSync(program, args, { input, timeout: 10000 })
  if (result.error) throw result.error
  const label = [program, ...args].join(' ') + (input ? ' < ' + input.toString('hex') : '')
  assert.equal(result.signal, null, label + ' terminated by ' + result.signal)
  if (reject) {
    assert.notEqual(result.status, 0, label + ' accepted invalid input')
  } else {
    assert.equal(result.status, 0, label + ' failed\n' + result.stderr)
  }
  return result.stdout
}

const { vectors } = JSON.parse(run([process.execPath, js, 'generate', checkout]))
for (const { name, values, offsets, hex } of vectors) {
  test(name + ' | JavaScript → Blood and Blood → JavaScript', () => {
    const fromJS = Buffer.from(hex, 'hex')
    const fromBlood = run([adapter, 'encode', ...values.map(String)])
    const count = String(values.length)
    const decodeBlood = [adapter, 'decode', count]
    const decodeJS = [process.execPath, js, 'decode', checkout, count]

    assert.equal(fromBlood.length, offsets.at(-1), 'encoded size')
    assert.equal(fromBlood.toString('hex'), hex, 'encoded bytes')
    assert.deepEqual(JSON.parse(run(decodeBlood, fromJS)), { values, offsets }, 'Blood decoder')
    assert.deepEqual(JSON.parse(run(decodeJS, fromBlood)), { values, offsets }, 'JS decoder')

    for (let i = 0; i < fromBlood.length; i++) {
      run(decodeBlood, fromJS.subarray(0, i), true)
      run(decodeJS, fromBlood.subarray(0, i), true)
    }
  })
}

test('empty sequence, surplus bytes and unsafe integers', () => {
  for (const decode of [[adapter, 'decode'], [process.execPath, js, 'decode', checkout]]) {
    assert.deepEqual(JSON.parse(run([...decode, '0'], Buffer.alloc(0))), { values: [], offsets: [] })
    run([...decode, '1'], Buffer.from('2a00', 'hex'), true)
    run([...decode, '1'], Buffer.from('ff0000000000002000', 'hex'), true)
  }
})

test('Blood adapter rejects malformed arguments', () => {
  for (const args of [['encode'], ['encode', '-1'], ['encode', '1.5'], ['encode', '9007199254740992'], ['decode', '-1']]) {
    run([adapter, ...args], Buffer.alloc(0), true)
  }
})
