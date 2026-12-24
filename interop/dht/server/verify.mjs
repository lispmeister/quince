import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { createInterface } from 'node:readline'
import test from 'node:test'
import HyperDHT from 'hyperdht'

const require = createRequire(import.meta.url)
assert.equal(require('hyperdht/package.json').version, '6.29.0')
const [server, client] = process.argv.slice(2)
assert(server && client, 'Usage: node verify.mjs PATH_TO_DHT_SERVER PATH_TO_DHT_DIRECT')
const host = '127.0.0.1'

function listener(t, expected, count = 1, timeout = 6000) {
  const proc = spawn(server, [String(timeout), String(count), expected], {
    stdio: ['ignore', 'pipe', 'inherit'], timeout: timeout + 2000
  })
  const exit = once(proc, 'close')
  const lines = createInterface({ input: proc.stdout })[Symbol.asyncIterator]()
  t.after(async () => {
    if (proc.exitCode === null) proc.kill()
    await exit
  })
  async function next() {
    const { done, value } = await lines.next()
    assert(!done, 'unexpected native server exit')
    return value.split(' ')
  }
  return {
    async address() {
      const [port, key] = await next()
      assert(Number(port) > 0 && Number(port) < 65536)
      assert.match(key, /^[0-9a-f]{64}$/)
      return { port: Number(port), key }
    },
    async accepted() {
      const [remoteKey, local, remote] = await next()
      return { remoteKey, local: Number(local), remote: Number(remote) }
    },
    async finish(code) {
      assert.deepEqual(await exit, [code, null])
      assert((await lines.next()).done, 'unexpected application output')
    }
  }
}

async function nativeExchange({ port, key }, input, code = 0) {
  const proc = spawn(client, [host, String(port), key, '4000'], { timeout: 5000 })
  const output = []
  proc.stdout.on('data', data => output.push(data))
  proc.stderr.pipe(process.stderr)
  const exit = once(proc, 'close')
  proc.stdin.end(input)
  assert.deepEqual(await exit, [code, null])
  if (code !== 0) {
    assert.equal(output.length, 0)
    return
  }
  const summary = JSON.parse(Buffer.concat(output))
  assert.equal(summary.remote_key, key)
  assert.equal(summary.remote_port, port)
  assert.deepEqual(Buffer.from(summary.message, 'hex'), Buffer.concat([Buffer.from('ACK '), input]))
  return { remoteKey: summary.local_key, local: summary.remote_id, remote: summary.local_id }
}

test('Blood accepts a pinned JS HyperDHT client with matching stream IDs', { timeout: 10000 }, async t => {
  const pair = HyperDHT.keyPair()
  const key = pair.publicKey.toString('hex')
  const peer = listener(t, key)
  const addr = await peer.address()
  const dht = new HyperDHT({
    host, port: [0, 0], keyPair: pair, bootstrap: [], nodes: [],
    ephemeral: true, connectionKeepAlive: false
  })
  t.after(() => dht.destroy())
  await dht.fullyBootstrapped()
  assert.equal(dht.bootstrapNodes.length, 0)
  assert.equal(dht.address().host, host)
  const socket = dht.connect(Buffer.from(addr.key, 'hex'), {
    relayAddresses: [{ host, port: addr.port }], localConnection: false
  })
  const chunks = []
  const input = randomBytes(32771)
  const done = once(socket, 'close')
  const end = once(socket, 'end')
  socket.on('data', data => chunks.push(Buffer.from(data)))
  await once(socket, 'connect')
  const ids = { remoteKey: key, local: socket.rawStream.remoteId, remote: socket.rawStream.id }
  assert.equal(socket.remotePublicKey.toString('hex'), addr.key)
  socket.end(input)
  await Promise.all([end, done])
  assert.deepEqual(Buffer.concat(chunks), Buffer.concat([Buffer.from('ACK '), input]))
  assert.deepEqual(await peer.accepted(), ids)
  await peer.finish(0)
})

test('Blood peers reconnect after rebinding the same port and identity', { timeout: 10000 }, async t => {
  const peer = listener(t, 'any', 2)
  const first = await peer.address()
  assert.deepEqual(await nativeExchange(first, randomBytes(23001)), await peer.accepted())
  const second = await peer.address()
  assert.deepEqual(second, first)
  assert.deepEqual(await nativeExchange(second, randomBytes(17)), await peer.accepted())
  await peer.finish(0)
})

test('unauthorized initiator gets an authenticated rejection and no stream', { timeout: 10000 }, async t => {
  const peer = listener(t, HyperDHT.keyPair().publicKey.toString('hex'))
  await nativeExchange(await peer.address(), 'unauthorized', 4)
  await peer.finish(4)
})

test('an idle accept consumes its deadline and closes', { timeout: 5000 }, async t => {
  const peer = listener(t, 'any', 1, 200)
  await peer.address()
  await peer.finish(3)
})
