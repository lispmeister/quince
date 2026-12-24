import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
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

// generate above verifies the upstream commit and the tracked JS files first.
// Each family supplies values in the reference codec's native JS types.
const c = createRequire(import.meta.url)(resolve(checkout, 'index.js'))
const families = ['integers', 'floats', 'big_numbers', 'buffers', 'fixed', 'strings', 'lexint',
  'typed_arrays', 'arrays', 'json_values', 'dates', 'dynamic', 'frames', 'addresses', 'records']
for (const family of families) {
  const { default: cases } = await import('../' + family + '/cases.mjs')
  const fixtures = cases(c)
  assert(fixtures.length, family + ' has no fixtures')
  for (const { name, codec, values, format, raw, rejectDecode } of fixtures) {
    const label = family + '/' + name + (rejectDecode ? ' (decode rejection)' : '')
    test(label + ' | ' + values.length + ' cases in both directions', () => {
      assert(values.length)
      const decode = [adapter, 'decode-one', family, name]
      for (const value of values) {
        const arg = format(value)
        const state = c.state()
        codec.preencode(state, value)
        state.buffer = Buffer.alloc(state.end)
        codec.encode(state, value)
        assert.equal(state.start, state.end, 'JS precomputed size')
        const fromJS = state.buffer
        const fromBlood = run([adapter, 'encode-one', family, name, arg])
        assert.deepEqual(fromBlood, fromJS, name + ' bytes for ' + arg)
        const reader = c.state(0, fromBlood.length, fromBlood)
        if (rejectDecode) {
          assert.throws(() => codec.decode(reader), /Out of bounds/)
          run(decode, fromJS, true)
          continue
        }
        // Some codecs normalize on decode (empty buffers, lossy large lexints).
        const expected = format(codec.decode(reader))
        assert.equal(reader.start, fromBlood.length)
        assert.deepEqual(JSON.parse(run(decode, fromJS)), { value: expected, offset: reader.start })
        if (!raw && fromJS.length) run(decode, fromJS.subarray(0, -1), true)
      }
    })
  }
}

test('fixed buffers reject incorrect widths in both implementations', () => {
  for (const width of [3, 32, 64]) {
    const fixed = c.fixed(width)
    for (const length of [1, 500]) {
      const bad = Buffer.alloc(length, 0xaa)
      assert.throws(() => c.encode(fixed, bad), /Incorrect buffer size/)
      run([adapter, 'encode-one', 'fixed', 'fixed' + width, bad.toString('hex')], undefined, true)
    }
  }
})

test('string decoders replace malformed UTF-8 within frame bounds', () => {
  for (const hex of ['e282', '8061c0aff09f', 'eda080', 'e228a1', 'e0a046', 'f5808080']) {
    const bytes = Buffer.from(hex, 'hex')
    for (const [name, codec, wire] of [
      ['string', c.string, Buffer.concat([Buffer.of(bytes.length), bytes])],
      ['raw_string', c.raw.string, bytes]
    ]) {
      const reader = c.state(0, wire.length, wire)
      const value = Buffer.from(codec.decode(reader)).toString('hex')
      const decoded = run([adapter, 'decode-one', 'strings', name], wire)
      assert.deepEqual(JSON.parse(decoded), { value, offset: reader.start })
    }
  }
})

test('invalid lengths, overflow and unused bytes fail in Blood', () => {
  for (const [family, codec, value] of [
    ['integers', 'int8', '-129'], ['integers', 'uint24', '16777216'],
    ['big_numbers', 'biguint', '-1'], ['big_numbers', 'bigint64', '9223372036854775808'],
    ['lexint', 'lexint', '7ff0000000000000']
  ]) {
    run([adapter, 'encode-one', family, codec, value], undefined, true)
  }
  for (const [family, name] of [['buffers', 'arraybuffer'], ['big_numbers', 'biguint'], ['strings', 'string']]) {
    const args = [adapter, 'decode-one', family, name]
    run(args, Buffer.alloc(9, 0xff), true) // max unsigned length, no payload
    run(args, Buffer.of(0, 0), true) // zero length followed by a surplus byte
  }
})

test('JSON rejects malformed documents and normalizes property order', () => {
  for (const [name, codec] of [['json', c.json], ['raw_json', c.raw.json]]) {
    const decode = [adapter, 'decode-one', 'json_values', name]
    const wire = text => c.encode(name === 'json' ? c.string : c.raw.string, text)
    for (const text of ['', '{', '[] trailing', '00', '1e-', '[true,]']) {
      const bad = wire(text)
      assert.throws(() => c.decode(codec, bad), SyntaxError)
      run(decode, bad, true)
    }
    const text = '{"z":1.0,"3":0,"1":1,"3":2,"01":{},"a":{"b":-0,"0":true}}'
    const value = JSON.parse(text)
    const raw = wire(text)
    assert.deepEqual(run([adapter, 'encode-one', 'json_values', name, text]), c.encode(codec, value))
    assert.deepEqual(JSON.parse(run(decode, raw)), { value: JSON.stringify(value), offset: raw.length })
  }
})

test('reject unknown tags, short frames and impossible container lengths', () => {
  const unknown = Buffer.of(10)
  assert.throws(() => c.decode(c.any, unknown), /Unknown type/)
  for (const [family, codec, bytes] of [
    ['dynamic', 'any', unknown],
    ['addresses', 'ip', Buffer.alloc(17, 7)],
    ['frames', 'frame_uint', Buffer.of(2, 0xfd, 0x68, 0x10)],
    ['frames', 'frame_uint', Buffer.of(3, 42)],
    ['arrays', 'array', Buffer.alloc(9, 0xff)],
    ['typed_arrays', 'uint32array', Buffer.alloc(9, 0xff)],
    ['records', 'nested', Buffer.alloc(9, 0xff)]
  ]) {
    run([adapter, 'decode-one', family, codec], bytes, true)
  }
})
