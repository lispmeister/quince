import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHmac, hkdfSync } from 'node:crypto'
import { test } from 'node:test'
import CipherState from 'noise-handshake/cipher.js'
import hmac from 'noise-handshake/hmac.js'
import { hkdf } from 'noise-handshake/hkdf.js'

const adapter = process.argv[2]
assert(adapter, 'Usage: node interop/crypto/symmetric/verify.mjs BLOOD_ADAPTER')

// Binary framing for deterministic public fixtures, independent of the wire codec.
function uint32(value) {
  const b = Buffer.alloc(4)
  b.writeUInt32LE(value)
  return b
}

function blood(mode, prefix, data, reject = false) {
  const { status, signal, stdout, stderr, error } = spawnSync(adapter, [mode], {
    input: Buffer.concat([uint32(prefix.length), prefix, data]),
    timeout: 10000
  })
  if (error) throw error
  assert.equal(signal, null)
  assert.equal(status, reject ? 1 : 0, mode + ' failed ' + stderr)
  if (reject) assert.equal(stdout.length, 0)
  return stdout
}

test('HMAC-BLAKE2b: compare batched input, empty values and long keys', () => {
  for (const n of [0, 1, 32, 64, 127, 128, 129, 256]) {
    const key = Buffer.alloc(n, 0x33)
    const data = Buffer.alloc(n, 0x22)
    const expected = Buffer.alloc(64)
    hmac(expected, [data.subarray(0, 32), data.subarray(32)], key)
    assert.deepEqual(expected, createHmac('blake2b512', key).update(data).digest())
    assert.deepEqual(blood('hmac', key, data), expected)
  }
})

test('Noise HKDF: compare both 64-byte outputs of mixKey and split', () => {
  const salt = Buffer.alloc(64, 0x33)
  for (const ikm of [Buffer.alloc(32, 0x22), Buffer.alloc(0)]) {
    const blocks = hkdf(salt, ikm)
    const expected = Buffer.from(hkdfSync('blake2b512', ikm, salt, Buffer.alloc(0), 128))
    assert.deepEqual(Buffer.concat(blocks), expected)
    const fromBlood = blood('hkdf', salt, ikm)
    assert.deepEqual(fromBlood.subarray(0, 64), blocks[0])
    assert.deepEqual(fromBlood.subarray(64), blocks[1])
  }
})

const key = Buffer.alloc(32, 0x55)
const associated = Buffer.from('version 0')
const empty = Buffer.alloc(0)

function cipher(counter) {
  const state = new CipherState(key)
  state.setNonce(counter)
  return state
}

function prefix(counter, ad, k = key) {
  return Buffer.concat([k, uint32(counter), ad])
}

test('Noise ChaChaPoly: both directions, nonce layout and maximum ciphertext', () => {
  assert.equal(CipherState.KEYBYTES, 32)
  assert.equal(CipherState.MACBYTES, 16)
  assert.equal(CipherState.NONCEBYTES, 8)
  const cases = [
    [0, empty, Buffer.from('Hello world')],
    [1, empty, empty],
    [2, associated, empty],
    [0x04030201, associated, Buffer.from('Hello world')],
    [0x80000000, Buffer.alloc(64, 9), Buffer.alloc(129, 0xf0)],
    [0xffffffff, associated, Buffer.alloc(65519, 8)]
  ]
  for (const [counter, ad, message] of cases) {
    const inputs = prefix(counter, ad)
    const fromJS = cipher(counter).encrypt(message, ad)
    const fromBlood = blood('seal', inputs, message)
    assert.equal(fromBlood.length, message.length + 16)
    assert.deepEqual(fromBlood, fromJS, 'ciphertext and appended authentication tag')
    assert.deepEqual(blood('open', inputs, fromJS), message)
    assert.deepEqual(cipher(counter).decrypt(fromBlood, ad), message)
  }
})

test('Noise ChaChaPoly: reject incorrect key, nonce, AD, ciphertext and tag', () => {
  const packet = cipher(33).encrypt(Buffer.from('Hello world'), associated)
  const inputs = prefix(33, associated)
  blood('open', prefix(33, associated, Buffer.alloc(32)), packet, true)
  blood('open', prefix(34, associated), packet, true)
  blood('open', prefix(33, Buffer.from('version 1')), packet, true)
  for (let i = 0; i < packet.length; i++) {
    const corrupt = Buffer.from(packet)
    corrupt[i] ^= 0xff
    assert.throws(() => cipher(33).decrypt(corrupt, associated))
    blood('open', inputs, corrupt, true)
  }
})

test('Noise ChaChaPoly: reject incomplete tags and oversized records', () => {
  const inputs = prefix(44, empty)
  for (const size of [0, 1, 15, 65536, 100000]) {
    const packet = Buffer.alloc(size)
    assert.throws(() => cipher(44).decrypt(packet))
    blood('open', inputs, packet, true)
  }
  for (const size of [65520, 90000]) {
    const message = Buffer.alloc(size, 8)
    assert.throws(() => cipher(44).encrypt(message))
    blood('seal', inputs, message, true)
  }
})
