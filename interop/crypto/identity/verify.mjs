// Run with the compiled crypto_identity.main binary. Use public fixtures only.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import crypto from 'hypercore-crypto'
import sodium from 'sodium-universal'

assert(process.argv[2], 'usage: node verify.mjs PATH_TO_CRYPTO_IDENTITY')
const adapter = resolve(process.argv[2])
const hex = data => data.toString('hex')
const empty = Buffer.alloc(0)
let comparisons = 0

function run (args, input, status = 0) {
  const result = spawnSync(adapter, args.map(String), { input, timeout: 10000 })
  if (result.error) throw result.error
  assert.equal(result.status, status, `${args[0]} exited ${result.status} ${result.stderr}`)
  if (status !== 0) assert.deepEqual(result.stdout, empty)
  comparisons++
  return result.stdout
}

// RFC 8032 section 7.1, TEST 1–3. The same seeds and messages appear in
// sodium-native/test/fixtures/crypto_sign.json.
const fixtures = [
  ['9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60', ''],
  ['4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb', '72'],
  ['c5aa8df43f9f837bedb7442f31dcb7b166d38535076f094b85ce3a2e0b4458f7', 'af82']
].map(([seedHex, message]) => {
  const seed = Buffer.from(seedHex, 'hex')
  return { seed, message: Buffer.from(message, 'hex'), ...crypto.keyPair(seed) }
})

function verify (message, signature, key, expected) {
  assert.equal(crypto.verify(message, signature, key), expected)
  run(['verify', hex(key), hex(signature)], message, expected ? 0 : 1)
}

for (const [i, { seed, publicKey, secretKey, message }] of fixtures.entries()) {
  const other = fixtures[(i + 1) % fixtures.length].publicKey
  assert.deepEqual(run(['public'], seed), publicKey)
  assert.deepEqual(run(['discovery'], publicKey), crypto.discoveryKey(publicKey))
  const signature = crypto.sign(message, secretKey)
  const signed = run(['sign', hex(message)], secretKey)
  assert.deepEqual(signed, signature)
  assert(crypto.verify(message, signed, publicKey))
  verify(message, signature, publicKey, true)
  verify(message, signature, other, false)
  verify(Buffer.concat([message, Buffer.of(1)]), signature, publicKey, false)
  verify(message, Buffer.alloc(64), publicKey, false)
  verify(message, signature.subarray(1), publicKey, false)
  verify(message, signature, publicKey.subarray(1), false)
  run(['sign', hex(message)], Buffer.concat([seed, other]), 1)
}
for (const n of [31, 33]) run(['public'], Buffer.alloc(n), 1)
for (const n of [63, 65]) run(['sign', ''], Buffer.alloc(n), 1)

// Exercise sodium-native's digest sizes and ordered chunks across block edges.
const inputs = [
  [],
  [Buffer.from('Hello, World!')],
  [Buffer.alloc(24, 3), Buffer.alloc(12, 99)],
  Array(10).fill(Buffer.from('Hej, Verden')),
  [Buffer.alloc(127, 1), Buffer.of(2), empty, Buffer.alloc(129, 3)]
]
for (const chunks of inputs) {
  const message = Buffer.concat(chunks)
  assert.deepEqual(run(['hash'], message), crypto.hash(chunks))
  for (const key of [empty, Buffer.alloc(32, 'lo'), Buffer.alloc(64, 42)]) {
    for (const size of [16, 32, 64]) {
      const expected = Buffer.alloc(size)
      sodium.crypto_generichash(expected, message, key.length ? key : undefined)
      const args = ['batch', size, key.length, ...chunks.map(chunk => chunk.length)]
      assert.deepEqual(run(args, Buffer.concat([key, message])), expected)
    }
  }
}
run(['batch', 0, 0], empty, 1)
run(['batch', 65, 0], empty, 1)
run(['batch', 32, 65], Buffer.alloc(65), 1)

for (const [name, ids] of [
  ['hyperswarm/secret-stream', [0, 1, 2]],
  ['hyperswarm/dht', [4, 5, 6, 0, 1]],
  ['foo', [1]],
  [Buffer.of(0, 255), [255, 0, 1, 255]],
  [empty, []]
]) {
  const expected = Buffer.concat(crypto.namespace(name, ids))
  assert.deepEqual(run(['namespaces', hex(Buffer.from(ids))], Buffer.from(name)), expected)
}

console.log(`Identity, signatures, hashes and namespaces passed ${comparisons} adapter checks`)
