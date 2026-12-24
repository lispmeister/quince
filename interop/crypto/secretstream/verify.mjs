import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import sodium from 'sodium-native'
import stream from 'sodium-secretstream'

const require = createRequire(import.meta.url)
assert.equal(require('sodium-native/package.json').version, '5.0.10')
assert.equal(require('sodium-secretstream/package.json').version, '1.2.0')
const adapter = process.argv[2]
assert(adapter, 'Usage: node verify.mjs PATH_TO_CRYPTO_SECRETSTREAM')

// Public test key shared with main.blood. Each sender generates its own header.
const key = Buffer.from(Array.from({ length: 32 }, (_, i) => i))
const {
  crypto_secretstream_xchacha20poly1305_init_push: initPush,
  crypto_secretstream_xchacha20poly1305_init_pull: initPull,
  crypto_secretstream_xchacha20poly1305_push: push,
  crypto_secretstream_xchacha20poly1305_pull: pull,
  crypto_secretstream_xchacha20poly1305_rekey: rekey,
  crypto_secretstream_xchacha20poly1305_TAG_FINAL: FINAL,
  crypto_secretstream_xchacha20poly1305_TAG_REKEY: REKEY,
  crypto_secretstream_xchacha20poly1305_TAG_PUSH: PUSH,
  crypto_secretstream_xchacha20poly1305_TAG_MESSAGE: MESSAGE
} = sodium

function run(records, header, reject = false) {
  const args = header === undefined
    ? ['push', JSON.stringify(records)]
    : ['pull', JSON.stringify(records), header]
  const result = spawnSync(adapter, args, { encoding: 'utf8', timeout: 10000 })
  if (result.error) throw result.error
  assert.equal(result.signal, null)
  assert.equal(result.status, reject ? 1 : 0, 'Blood ' + args[0] + ' ' + result.stderr)
  if (reject) return assert.equal(result.stdout, '')
  return JSON.parse(result.stdout)
}

const bytes = hex => Buffer.from(hex, 'hex')
const hex = data => data.toString('hex')
const sample = (n, offset) => Buffer.from(Array.from({ length: n }, (_, i) => (i + offset) & 255))
const records = [0, 1, 15, 16, 17, 31, 32, 63, 64, 65, 1024, 4097, 5].map((n, i) => ({
  data: hex(sample(n, i)),
  ad: hex(sample([0, 1, 15, 16, 17][i % 5], 99)),
  tag: ({ 1: PUSH, 3: REKEY, 12: FINAL })[i] ?? MESSAGE,
  rekey: i === 6
}))

function sodiumSequence() {
  const state = Buffer.alloc(stream.STATEBYTES)
  const header = Buffer.alloc(stream.HEADERBYTES)
  initPush(state, header, key)
  const frames = records.map(record => {
    if (record.rekey) rekey(state)
    const msg = bytes(record.data)
    const frame = Buffer.alloc(msg.length + stream.ABYTES)
    assert.equal(push(state, frame, msg, bytes(record.ad), record.tag), frame.length)
    // The receiver learns the tag only by authenticating the frame.
    return { ...record, data: hex(frame), tag: 0 }
  })
  return { frames, header: hex(header) }
}

test('sodium-native → Blood with AD, tagged and explicit rekey, FINAL payload', () => {
  const { frames, header } = sodiumSequence()
  assert.deepEqual(run(frames, header), {
    header,
    records: records.map(({ data, tag }) => ({ data, tag }))
  })
})

test('Blood → sodium-native across padding and ChaCha20 block boundaries', () => {
  const transcript = run(records)
  const state = Buffer.alloc(stream.STATEBYTES)
  assert.equal(bytes(transcript.header).length, 24)
  initPull(state, bytes(transcript.header), key)
  assert.equal(transcript.records.length, records.length)
  for (const [i, record] of records.entries()) {
    if (record.rekey) rekey(state)
    const frame = bytes(transcript.records[i].data)
    const msg = Buffer.alloc(bytes(record.data).length)
    const tag = Buffer.alloc(1)
    assert.equal(frame.length, msg.length + 17)
    assert.equal(pull(state, msg, tag, frame, bytes(record.ad)), msg.length)
    assert.equal(tag[0], record.tag)
    assert.equal(hex(msg), record.data)
  }
})

test('Blood rejects reordered, replayed, modified, short or unfinished streams', () => {
  const { frames, header } = sodiumSequence()
  const reject = input => run(input, header, true)
  reject([frames[1], frames[0], ...frames.slice(2)])
  reject([frames[0], ...frames])
  reject(frames.slice(0, -1))
  reject([...frames, frames[0]])
  const badHeader = bytes(header)
  badHeader[23] ^= 1
  run(frames, hex(badHeader), true)
  const change = (i, update) => reject(frames.with(i, { ...frames[i], ...update }))
  change(6, { rekey: false })
  change(1, { ad: '' })
  change(0, { data: frames[0].data.slice(2) })
  for (const offset of [0, 1, 17]) {
    const broken = bytes(frames[1].data)
    broken[offset] ^= 1
    change(1, { data: hex(broken) })
  }
})

test('sodium-secretstream wrapper in both directions with empty FINAL', () => {
  const sender = new stream.Push(key)
  const plain = Buffer.from('public fixture')
  const message = { data: hex(plain), ad: '', tag: MESSAGE, rekey: false }
  const last = { ...message, data: '', tag: FINAL }
  const js = run([
    { ...message, data: hex(sender.next(plain)) },
    { ...message, data: hex(sender.final()) }
  ], hex(sender.header))
  assert.deepEqual(js.records, [{ data: hex(plain), tag: MESSAGE }, { data: '', tag: FINAL }])

  const blood = run([message, last])
  const receiver = new stream.Pull(key)
  receiver.init(bytes(blood.header))
  assert.deepEqual(receiver.next(bytes(blood.records[0].data)), plain)
  assert.equal(receiver.final, false)
  assert.equal(receiver.next(bytes(blood.records[1].data)).length, 0)
  assert.equal(receiver.final, true)
})
