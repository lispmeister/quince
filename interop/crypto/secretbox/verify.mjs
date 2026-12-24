import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import sodium from 'sodium-native'

const adapter = process.argv[2]
assert(adapter, 'Usage: node interop/crypto/secretbox/verify.mjs BLOOD_ADAPTER')

// Deterministic public fixtures only. Packet framing stays outside SecretBox.
const key = Buffer.from(Array.from({ length: 32 }, (_, i) => i))
const nonce = Buffer.from(Array.from({ length: 24 }, (_, i) => 255 - i))
const mac = sodium.crypto_secretbox_MACBYTES
assert.equal(mac, 16)

function blood(mode, k, n, data, reject = false) {
  const { status, signal, stdout, stderr, error } = spawnSync(adapter, [mode], {
    input: Buffer.concat([k, n, data]),
    timeout: 10000
  })
  if (error) throw error
  assert.equal(signal, null)
  assert.equal(status, reject ? 1 : 0, mode + ' failed ' + stderr)
  if (reject) assert.equal(stdout.length, 0)
  return stdout
}

function compare(k, n, plain) {
  const fromJS = Buffer.alloc(plain.length + mac)
  sodium.crypto_secretbox_easy(fromJS, plain, n, k)
  const fromBlood = blood('seal', k, n, plain)
  assert.deepEqual(fromBlood, fromJS, 'MAC followed by ciphertext')
  assert.deepEqual(blood('open', k, n, fromJS), plain, 'JS → Blood')
  const opened = Buffer.alloc(plain.length)
  assert(sodium.crypto_secretbox_open_easy(opened, fromBlood, n, k))
  assert.deepEqual(opened, plain, 'Blood → JS')
  return fromBlood
}

test('SecretBox: Poly1305, first-block and subsequent block boundaries', () => {
  for (const size of [0, 1, 15, 16, 17, 31, 32, 33, 63, 64, 65, 95, 96, 97, 131, 1472, 16385, 65507]) {
    const n = Buffer.from(nonce)
    n.writeUInt32LE(size, 20)
    const message = Buffer.alloc(size)
    for (let i = 0; i < size; i++) message[i] = (i * 13 + 19) & 255
    compare(key, n, message)
  }
})

// sodium-native 1acca489656a248ab91cb8d8767ca2052fc862a1, test/crypto_secretbox.js
test('SecretBox: detached tag layout and overlapping Node buffers', () => {
  const message = Buffer.from('Hej, Verden!')
  const packet = compare(key, nonce, message)
  const tag = Buffer.alloc(mac)
  const body = Buffer.alloc(message.length)
  sodium.crypto_secretbox_detached(body, tag, message, nonce, key)
  assert.deepEqual(packet, Buffer.concat([tag, body]))
  const overlap = Buffer.alloc(message.length + mac)
  message.copy(overlap, mac)
  sodium.crypto_secretbox_easy(overlap, overlap.subarray(mac), nonce, key)
  assert.deepEqual(packet, overlap)
  assert(sodium.crypto_secretbox_open_easy(overlap.subarray(mac), overlap, nonce, key))
  assert.deepEqual(overlap.subarray(mac), message)
})

test('SecretBox: datagram counter and full nonce layouts', () => {
  // @hyperswarm/secret-stream sends the first eight bytes and pads with zeros.
  // hyperdht/lib/secure-payload.js transmits the full 24-byte nonce.
  for (const size of [8, 24]) {
    const n = Buffer.alloc(24)
    for (let i = 0; i < size; i++) n[i] = i + 1
    const plain = Buffer.from('datagram')
    const packet = compare(key, n, plain)
    const wire = Buffer.concat([n.subarray(0, size), packet])
    const reconstructed = Buffer.alloc(24)
    wire.copy(reconstructed, 0, 0, size)
    assert.deepEqual(blood('open', key, reconstructed, wire.subarray(size)), plain)
  }
})

test('SecretBox: reject short, corrupted or extended packets without plaintext', () => {
  const n = Buffer.alloc(24, 42)
  const packet = compare(key, n, Buffer.alloc(65, 0xab))
  for (let i = 0; i <= mac; i++) blood('open', key, n, packet.subarray(0, i), true)
  for (const index of [0, 15, 16, packet.length - 1]) {
    const changed = Buffer.from(packet)
    changed[index] ^= 1
    blood('open', key, n, changed, true)
    assert.equal(sodium.crypto_secretbox_open_easy(Buffer.alloc(65), changed, n, key), false)
  }
  blood('open', key, n, packet.subarray(0, -1), true)
  blood('open', key, n, Buffer.concat([packet, Buffer.of(0)]), true)
  blood('open', Buffer.alloc(32), n, packet, true)
  blood('open', key, Buffer.alloc(24), packet, true)
  blood('seal', key, n.subarray(1), Buffer.alloc(0), true)
})
