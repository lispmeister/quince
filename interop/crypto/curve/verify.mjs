import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import curve from 'noise-curve-ed'
import sodium from 'sodium-native'

function blood(op, input, reject = false) {
  const result = spawnSync(process.argv[2], [op], { input, timeout: 10000 })
  if (result.error) throw result.error
  assert.equal(result.signal, null)
  assert.equal(result.status, reject ? 1 : 0, String(result.stderr))
  assert.equal(result.stdout.length, reject ? 0 : 32)
  return result.stdout
}

test('seeded public keys and reciprocal Ed25519 Noise DH', () => {
  for (const byte of [0, 1, 42, 127, 254, 255]) {
    const seed = Buffer.alloc(32, byte)
    const a = curve.generateKeyPair(seed)
    const b = curve.generateKeyPair(Buffer.alloc(32, byte ^ 0xff))
    assert.deepEqual(blood('public', seed), a.publicKey)
    const shared = blood('seed', Buffer.concat([seed, b.publicKey]))
    assert.deepEqual(shared, curve.dh(b.publicKey, a))
    assert.deepEqual(shared, curve.dh(a.publicKey, b))
  }
})

test('explicit scalar, including the ignored high bit', () => {
  const peer = curve.generateKeyPair(Buffer.alloc(32, 7)).publicKey
  for (const byte of [1, 3, 0x80, 0xff]) {
    const scalar = Buffer.alloc(32, byte)
    const out = Buffer.alloc(32)
    sodium.crypto_scalarmult_ed25519_noclamp(out, scalar, peer)
    assert.deepEqual(curve.dh(peer, { scalar }), out)
    assert.deepEqual(blood('scalar', Buffer.concat([scalar, peer])), out)
  }
})

test('invalid peer points, zero scalar and bad lengths fail closed', () => {
  const scalar = Buffer.alloc(32, 7)
  const identity = Buffer.alloc(32)
  identity[0] = 1
  for (const peer of [identity, Buffer.alloc(32), Buffer.alloc(32, 255)]) {
    assert.throws(() => curve.dh(peer, { scalar }))
    blood('scalar', Buffer.concat([scalar, peer]), true)
    blood('seed', Buffer.concat([scalar, peer]), true)
  }
  const peer = curve.generateKeyPair(scalar).publicKey
  assert.throws(() => curve.dh(peer, { scalar: Buffer.alloc(32) }))
  blood('scalar', Buffer.concat([Buffer.alloc(32), peer]), true)
  for (const n of [0, 1, 63, 65]) blood('seed', Buffer.alloc(n), true)
})
