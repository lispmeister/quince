import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import test from 'node:test'
import UDX from 'udx-native'

const require = createRequire(import.meta.url)
assert.equal(require('udx-native/package.json').version, '1.19.2')
const adapter = process.argv[2]
assert(adapter, 'Usage: node verify.mjs PATH_TO_UDX_PACKETS')
const host = '127.0.0.1'
const nativeId = 0x01020304
const bloodId = 0x05060708
const nativeSeq = 42
const firstSeq = 0xfffffffe

function run(operation, input) {
  const result = spawnSync(adapter, [operation], { input, timeout: 5000 })
  if (result.error) throw result.error
  assert.equal(result.status, 0, operation + ' ' + result.stderr.toString())
  return result.stdout
}

function encode(fields) {
  return run('encode', JSON.stringify(fields))
}

function hex(text) {
  return Buffer.from(text).toString('hex')
}

function checkPacket(wire, flags, ack, sacks = [], payload = '') {
  const fields = JSON.parse(run('decode', wire))
  assert.deepEqual(fields, {
    flags, stream_id: bloodId, window: wire.readUInt32LE(8), seq: nativeSeq,
    ack, sacks, padding: '', payload: hex(payload)
  })
  assert.deepEqual(encode(fields), wire)
}

test('UDX v1 messages, data and acknowledgments across sequence wrap', { timeout: 15000 }, async t => {
  const raw = createSocket('udp4')
  const udx = new UDX()
  const sock = udx.createSocket()
  const stream = udx.createStream(nativeId, { seq: nativeSeq })
  t.after(() => {
    raw.close()
    stream.destroy()
    return sock.close()
  })
  raw.bind(0, host)
  await once(raw, 'listening', { signal: t.signal })
  sock.bind(0, host)
  stream.connect(sock, bloodId, raw.address().port, host, { ack: firstSeq })

  const receive = () => once(raw, 'message', { signal: t.signal })
  function send(flags, seq, payload, padding = '', ack = nativeSeq) {
    const packet = encode({
      flags, stream_id: nativeId, window: 4 * 1024 * 1024, seq,
      ack, sacks: [], padding, payload: hex(payload)
    })
    raw.send(packet, sock.address().port, host)
  }

  const outgoing = receive()
  await stream.send(Buffer.from('from native'))
  checkPacket((await outgoing)[0], 8, firstSeq, [], 'from native')
  const incoming = once(stream, 'message', { signal: t.signal })
  send(8, firstSeq, 'from Blood')
  assert.equal((await incoming)[0].toString(), 'from Blood')

  const chunks = []
  stream.on('data', chunk => chunks.push(Buffer.from(chunk)))
  // Hold back "a" to force actual native SACK ranges, including two gaps.
  for (const [seq, byte, expected] of [
    [0xffffffff, 'b', [{ start: 0xffffffff, end: 0 }]],
    [0, 'c', [{ start: 0xffffffff, end: 1 }]],
    [2, 'e', [{ start: 0xffffffff, end: 1 }, { start: 2, end: 3 }]],
    [1, 'd', [{ start: 0xffffffff, end: 3 }]]
  ]) {
    const state = receive()
    send(1, seq, byte)
    checkPacket((await state)[0], 4, firstSeq, expected)
    assert.equal(chunks.length, 0)
  }
  const state = receive()
  send(1, firstSeq, 'a', '000000')
  checkPacket((await state)[0], 0, 3)
  assert.equal(Buffer.concat(chunks).toString(), 'abcde')

  const data = receive()
  stream.write(Buffer.from('reply'))
  checkPacket((await data)[0], 1, 3, [], 'reply')
  const flushed = stream.flush()
  send(0, 3, '', '', nativeSeq + 1)
  assert.equal(await flushed, true)
})
