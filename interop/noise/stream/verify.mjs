import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import NoiseStream from '@hyperswarm/secret-stream'

const require = createRequire(import.meta.url)
assert.equal(require('@hyperswarm/secret-stream/package.json').version, '6.9.1')
const adapter = process.argv[2]
assert(adapter, 'Usage: node verify.mjs PATH_TO_NOISE_STREAM')

// Public test-only split keys. Feed each side its peer's receive key as tx.
const hash = Buffer.from(Array.from({ length: 64 }, (_, n) => n))
const tx = Buffer.alloc(32, 0x11)
const rx = Buffer.alloc(32, 0x22)
const hex = data => data.toString('hex')
const bytes = value => Buffer.from(value, 'hex')
const bad = (data, i) => {
  const copy = Buffer.from(data)
  copy[i] ^= 1
  return copy
}

function run(input, reject = false) {
  const result = spawnSync(adapter, [], {
    input: JSON.stringify(input), encoding: 'utf8', timeout: 10000, maxBuffer: 8 * 1024 * 1024
  })
  if (result.error) throw result.error
  assert.equal(result.signal, null)
  assert.equal(result.status, reject ? 1 : 0, 'Blood framing adapter ' + result.stderr)
  if (reject) return assert.equal(result.stdout, '')
  return JSON.parse(result.stdout)
}

function checkWire(wire, initiator, messages) {
  assert.equal(wire.readUIntLE(0, 3), 56)
  assert.deepEqual(wire.subarray(3, 35), NoiseStream.id(hash, initiator))
  let offset = 59
  for (const msg of messages) {
    const n = msg.length + 17
    assert.equal(wire.readUIntLE(offset, 3), n)
    offset += 3 + n
  }
  assert.equal(wire.length, offset, 'no extra record at raw EOF')
}

for (const initiator of [true, false]) {
  test('external handshake and reciprocal keys, JavaScript initiator = ' + initiator, { timeout: 20000 }, async t => {
    const js = new NoiseStream(initiator, null, { handshake: { hash, tx, rx } })
    t.after(() => js.destroy())
    const raw = js.rawStream
    const frames = []
    const packets = []
    const messages = []
    const datagrams = []
    raw.on('data', data => frames.push(Buffer.from(data)))
    // The upstream in-memory bridge supplies the ordered transport. Emulate
    // UDX's datagram send and message event without opening external sockets.
    raw.send = packet => packets.push(Buffer.from(packet))
    js.on('message', data => datagrams.push(Buffer.from(data)))
    assert.equal(await js.opened, true)
    const outbound = [Buffer.from('hello'), Buffer.alloc(0), Buffer.alloc(70001, 0xb5)]
    const incoming = [Buffer.from('reply'), Buffer.alloc(0), Buffer.alloc(318, 0x73)]
    const unordered = [Buffer.from('first'), Buffer.from('second')]
    const end = once(raw, 'end')
    for (const msg of outbound) js.write(msg)
    for (const msg of unordered) js.send(msg)
    js.end()
    await end
    const wire = Buffer.concat(frames)
    checkWire(wire, initiator, outbound)
    const input = {
      initiator: !initiator,
      tx: hex(rx), rx: hex(tx), hash: hex(hash),
      messages: incoming.map(hex),
      datagrams: unordered.map(hex),
      wire: hex(wire),
      packets: [packets[1], Buffer.alloc(23), bad(packets[0], 10), packets[0]].map(hex),
      fragment: initiator ? 1 : 0
    }
    const result = run(input)
    assert.deepEqual(result.messages.map(bytes), outbound)
    assert.deepEqual(result.datagrams.map(bytes), [...unordered].reverse())
    const back = bytes(result.wire)
    checkWire(back, !initiator, incoming)
    const [first, second] = result.packets.map(bytes)
    assert.equal(second.readBigUInt64LE(), BigInt.asUintN(64, first.readBigUInt64LE() + 1n))
    for (const packet of [second, Buffer.alloc(23), bad(first, 8), first]) {
      raw.reverse.emit('message', packet)
    }
    assert.deepEqual(datagrams, [...unordered].reverse())
    // The bridge closes both halves once raw input ends. Drain data before
    // ending the reverse direction, including zero-length messages.
    const drained = new Promise((resolve, reject) => {
      js.once('error', reject)
      js.on('data', data => {
        messages.push(Buffer.from(data))
        if (messages.length === incoming.length) resolve()
      })
    })
    const closed = once(js, 'close')
    const width = initiator ? back.length : 1
    for (let at = 0; at < back.length; at += width) raw.write(back.subarray(at, at + width))
    await drained
    raw.end()
    await closed
    assert.deepEqual(messages, incoming)

    if (!initiator) return
    const damaged = new NoiseStream(initiator, null, { handshake: { hash, tx, rx } })
    t.after(() => damaged.destroy())
    assert.equal(await damaged.opened, true)
    const error = once(damaged, 'error')
    damaged.rawStream.write(bad(back, 62))
    assert.match((await error)[0].message, /pull failed/)
    const reject = data => run({ ...input, wire: hex(data), fragment: 0 }, true)
    for (const i of [0, 3, 35, 62, 63, wire.length - 1]) reject(bad(wire, i))
    for (const end of [0, 1, 2, 58, 60, 61, wire.length - 1]) reject(wire.subarray(0, end))
    const afterFirst = 59 + 20 + outbound[0].length
    reject(Buffer.concat([wire.subarray(0, afterFirst), wire.subarray(59)]))
    run({ ...input, rx: hex(rx) }, true)
  })
}
