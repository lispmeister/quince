import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { createInterface } from 'node:readline'
import test from 'node:test'
import UDX from 'udx-native'

const adapter = process.argv[2]
assert(adapter, 'Usage: node interop/udx/advanced/verify.mjs PATH_TO_ADAPTER')
assert.equal(createRequire(import.meta.url)('udx-native/package.json').version, '1.19.2')
const host = '127.0.0.1'
const half = 384 * 1024

function payload(index, fromJS) {
  const bytes = Buffer.alloc(2 * half)
  for (let i = 0; i < bytes.length; i++) bytes[i] = index * 97 + i * 13 + (i >>> 8) + (fromJS ? 31 : 0)
  return bytes
}

// The proxies keep the address checks real. Only stream 101 moves to a
// different JS socket and a new path. Stream 102 remains on the first path.
test('shared socket, variable latency, lost probes and validated migration', { timeout: 30000 }, async t => {
  const udx = new UDX()
  const peers = [udx.createSocket(), udx.createSocket()]
  const proxies = [createSocket('udp4'), createSocket('udp4')]
  const streams = [udx.createStream(201), udx.createStream(202)]
  const timers = new Set()
  const failure = Promise.withResolvers()
  let child
  t.after(async () => {
    for (const timer of timers) clearTimeout(timer)
    if (child && child.exitCode === null) child.kill('SIGKILL')
    for (const stream of streams) if (!stream.destroyed) stream.destroy()
    for (const proxy of proxies) proxy.close()
    await Promise.all(peers.map(peer => peer.close()))
  })
  for (const peer of peers) peer.bind(0, host)
  for (const proxy of proxies) {
    proxy.bind(0, host)
    await once(proxy, 'listening')
    proxy.on('error', failure.reject)
  }

  child = spawn(adapter, proxies.map(p => String(p.address().port)), {
    stdio: ['ignore', 'pipe', 'pipe'], timeout: 23000
  })
  let log = ''
  child.stderr.on('data', data => { log += data })
  const results = []
  const ready = Promise.withResolvers()
  const output = createInterface({ input: child.stdout })
  let port
  output.on('line', line => {
    try {
      if (!port) {
        port = Number(line)
        assert(Number.isInteger(port) && port > 0 && port <= 65535)
        ready.resolve()
      } else results.push(JSON.parse(line))
    } catch (error) { failure.reject(error) }
  })
  const exit = once(child, 'close').then(([code, signal]) => {
    if (code !== 0) failure.reject(new Error('Blood exited ' + (signal || code) + ' ' + log))
  })
  await Promise.race([ready.promise, failure.promise])

  const lost = new Set()
  const capped = [0, 0]
  const padded = [0, 0]
  const delays = new Set()
  let changed = false
  let echoed = false
  let moving
  for (const [path, proxy] of proxies.entries()) {
    proxy.on('message', (packet, from) => {
      if (from.address !== host || packet.length < 20) return
      const fromBlood = from.port === port
      if (!fromBlood && from.port !== peers[path].address().port) return
      const id = packet.readUInt32LE(4) - (fromBlood ? 201 : 101)
      if (id < 0 || id > 1 || (path === 1 && id !== 0)) return
      const destination = fromBlood ? peers[path].address().port : port
      const deliver = () => proxy.send(packet, destination, host)
      if (!fromBlood) return deliver()
      if (path === 1 && packet[2] === 8 && !moving) {
        // The addon changes the local socket as well as the remote address.
        // A drained stream can emit remote-changed synchronously and
        // return null. Subscribe before calling the native binding.
        moving = true
        streams[0].once('remote-changed', () => { changed = true })
        Promise.resolve(streams[0].changeRemote(peers[1], 101, proxy.address().port, host)).catch(failure.reject)
      }
      if (!(packet[2] & 1)) return deliver()
      if (packet[3] > 0) padded[path]++
      if (path === 0 && packet.length + 28 > 1264) {
        capped[id]++
        return
      }
      const seq = packet.readUInt32LE(12)
      if (seq === 0 && !lost.has(id)) {
        lost.add(id)
        return
      }
      const delay = seq < 200 ? 1 : seq < 330 ? 7 : 2
      delays.add(delay)
      const timer = setTimeout(() => {
        timers.delete(timer)
        deliver()
      }, delay)
      timers.add(timer)
    })
  }
  const done = streams.map((stream, id) => {
    stream.on('error', failure.reject)
    stream.connect(peers[0], 101 + id, proxies[0].address().port, host)
    const source = payload(id, true)
    const chunks = []
    let received = 0
    stream.on('data', bytes => {
      chunks.push(bytes)
      received += bytes.length
      if (received === 2 * half) stream.end()
    })
    if (id === 0) {
      stream.on('message', nonce => {
        if (nonce.length !== 16) return failure.reject(new Error('bad challenge size'))
        stream.send(nonce).then(() => {
          if (echoed) return
          echoed = true
          stream.write(source.subarray(half))
        }, failure.reject)
      })
      stream.write(source.subarray(0, half))
    } else {
      stream.write(source)
    }
    return once(stream, 'close').then(() => {
      assert.equal(received, 2 * half)
      assert(Buffer.concat(chunks).equals(payload(id, false)), 'wrong stream or wrong payload')
    })
  })
  await Promise.race([Promise.all([...done, exit]), failure.promise])
  console.log('UDX paths', results, 'capped probes', capped)
  assert(changed && echoed)
  assert.equal(lost.size, 2)
  assert.deepEqual(delays, new Set([1, 2, 7]))
  assert(padded.every(count => count > 0))
  assert(capped[1] > 0 && capped[1] <= 3)
  assert.equal(results.length, 2)
  for (const [id, stats] of results.entries()) {
    assert.equal(stats.received, 2 * half)
    assert.equal(stats.hash, createHash('sha256').update(payload(id, true)).digest('hex'))
    assert(stats.retries > 0 && stats.blocked > 0 && stats.rounds > 0)
  }
  assert(results[0].mtu > 1264)
  assert.equal(results[1].mtu, 1264)
  assert(results[1].failed_probes >= capped[1])
  assert(results[1].rack > 0)
})
