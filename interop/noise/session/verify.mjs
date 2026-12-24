import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { test } from 'node:test'
import NoiseWrap from 'hyperdht/lib/noise-wrap.js'
import curve from 'noise-curve-ed'
import Stream from '@hyperswarm/secret-stream'

const adapter = process.argv[2]
assert(adapter, 'Pass the noise_session adapter path')
const options = { timeout: 15000 }

// The four-byte envelope keeps the test pipe independent of stream framing.
function blood(t, initiator) {
  const proc = spawn(adapter, [initiator ? 'initiator' : 'responder'], { stdio: ['pipe', 'pipe', 'inherit'] })
  const exit = once(proc, 'close')
  t.after(() => { if (proc.exitCode === null) proc.kill() })
  const source = proc.stdout[Symbol.asyncIterator]()
  let pending = Buffer.alloc(0)
  async function take(n) {
    while (pending.length < n) {
      const chunk = await source.next()
      assert(!chunk.done, 'unexpected adapter EOF')
      pending = Buffer.concat([pending, chunk.value])
    }
    const result = pending.subarray(0, n)
    pending = pending.subarray(n)
    return result
  }
  async function get() {
    const n = (await take(4)).readUInt32LE()
    assert(n <= 1024 * 1024)
    return take(n)
  }
  function put(data) {
    const prefix = Buffer.alloc(4)
    prefix.writeUInt32LE(data.length)
    proc.stdin.write(Buffer.concat([prefix, data]))
  }
  return {
    key: get,
    start(peer) { if (initiator) put(peer) },
    send: get,
    recv: put,
    async finish() {
      const result = {}
      for (const field of ['remotePublicKey', 'hash', 'tx', 'rx', 'holepunchSecret', 'remoteId']) {
        result[field] = await get()
      }
      return result
    },
    async write(data) { put(data); return get() },
    async read(wire) {
      put(wire)
      const result = await get()
      assert.deepEqual(await exit, [0, null])
      return result
    },
    async rejected() {
      assert.deepEqual(await exit, [1, null])
      assert.equal(pending.length, 0)
      assert.equal((await source.next()).done, true)
    }
  }
}

function javascript(t, initiator) {
  const keys = curve.generateKeyPair()
  let noise, state, stream
  return {
    key: () => keys.publicKey,
    start(peer) { noise = new NoiseWrap(keys, initiator ? peer : null) },
    send(invalid) {
      if (invalid) return noise.handshake.send(Buffer.of(2))
      return Buffer.from(noise.send({
        error: 0, firewall: 1,
        udx: { id: initiator ? 1001 : 1002, seq: 4, reusableSocket: true },
        secretStream: { version: 1 }
      }))
    },
    recv(message) {
      const payload = noise.recv(Buffer.from(message))
      assert.equal(payload.version, 1)
      assert.equal(payload.error, 0)
      assert.equal(payload.firewall, 1)
      assert.equal(payload.secretStream.version, 1)
      assert.deepEqual(payload.udx, { version: 1, id: initiator ? 1002 : 1001, seq: 4, reusableSocket: true })
    },
    finish() { state = noise.final(); return state },
    async write(data) {
      stream = new Stream(initiator, null, { handshake: state })
      t.after(() => stream.destroy())
      const raw = stream.rawStream
      const chunks = []
      raw.on('data', chunk => chunks.push(Buffer.from(chunk)))
      assert.equal(await stream.opened, true)
      const done = once(raw, 'end')
      stream.write(data)
      stream.end()
      await done
      return Buffer.concat(chunks)
    },
    async read(wire) {
      const result = once(stream, 'data')
      const closed = once(stream, 'close')
      stream.rawStream.write(wire)
      const [data] = await result
      stream.rawStream.end()
      await closed
      return data
    }
  }
}

for (const client of [javascript, blood]) {
  for (const server of [javascript, blood]) {
    test(client.name + ' → ' + server.name + ' | HyperDHT IK and encrypted stream', options, async t => {
      const a = client(t, true)
      const b = server(t, false)
      const [ak, bk] = await Promise.all([a.key(), b.key()])
      a.start(bk)
      b.start()
      b.recv(await a.send())
      a.recv(await b.send())
      const [left, right] = await Promise.all([a.finish(), b.finish()])
      assert.deepEqual(left.remotePublicKey, bk)
      assert.deepEqual(right.remotePublicKey, ak)
      assert.equal(left.hash.length, 64)
      assert.deepEqual(left.hash, right.hash)
      assert.deepEqual(left.holepunchSecret, right.holepunchSecret)
      assert.deepEqual(left.tx, right.rx)
      assert.deepEqual(left.rx, right.tx)
      assert.notDeepEqual(left.tx, left.rx)
      const hello = Buffer.from('Hello 🌾 from ' + client.name)
      const reply = Buffer.from('Reply\0from ' + server.name)
      const [request, response] = await Promise.all([a.write(hello), b.write(reply)])
      assert.deepEqual(request.subarray(3, 35), right.remoteId)
      assert.deepEqual(response.subarray(3, 35), left.remoteId)
      const [one, two] = await Promise.all([b.read(request), a.read(response)])
      assert.deepEqual(one, hello)
      assert.deepEqual(two, reply)
    })
  }
}

for (const bad of ['wrong responder', 'damaged request', 'unsupported payload version', 'truncated request']) {
  test('Blood rejects ' + bad, options, async t => {
    const a = javascript(t, true)
    const b = blood(t, false)
    const peer = await b.key()
    a.start(bad === 'wrong responder' ? curve.generateKeyPair().publicKey : peer)
    const request = a.send(bad === 'unsupported payload version')
    if (bad === 'damaged request') request[request.length - 1] ^= 1
    b.recv(bad === 'truncated request' ? request.subarray(0, 65) : request)
    await b.rejected()
  })
}

test('Blood rejects a damaged reply', options, async t => {
  const a = blood(t, true)
  const b = javascript(t, false)
  await a.key()
  a.start(b.key())
  b.start()
  b.recv(await a.send())
  const response = b.send()
  response[response.length - 1] ^= 1
  a.recv(response)
  await a.rejected()
})
