import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { createInterface } from 'node:readline'
import { test } from 'node:test'
import UDX from 'udx-native'

const require = createRequire(import.meta.url)
assert.equal(require('udx-native/package.json').version, '1.19.2')
const adapter = process.argv[2]
assert(adapter, 'Usage: node verify.mjs PATH_TO_UDX_STREAMS')
const host = '127.0.0.1'
const size = 384 * 1024 + 31
const block = 16384

function payload(id) {
  const data = Buffer.alloc(size)
  for (let i = 0; i < size; i++) data[i] = (i * 17 + (i >>> 8) * 29 + id * 131) & 255
  return data
}

function jsEndpoint(id, proxyPort, register, cleanup) {
  const udx = new UDX()
  const socket = udx.createSocket()
  socket.bind(0, host)
  const stream = udx.createStream(id)
  stream.connect(socket, 3 - id, proxyPort, host)
  cleanup.push(async () => {
    if (!stream.destroyed) stream.destroy()
    await socket.close()
  })
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256')
    let received = 0
    let blocked = 0
    let eof = false
    stream.on('data', data => {
      received += data.length
      hash.update(data)
    })
    stream.once('end', () => { eof = true })
    stream.on('error', reject)
    socket.on('error', reject)
    stream.once('close', () => resolve({ received, blocked, eof, hash: hash.digest('hex') }))
    const data = payload(id)
    let offset = 0
    function send() {
      while (offset < size) {
        const part = data.subarray(offset, offset + block)
        offset += part.length
        if (!stream.write(part)) {
          blocked++
          stream.once('drain', send)
          return
        }
      }
      stream.end()
    }
    register(id, socket.address().port)
    send()
  })
}

function bloodEndpoint(id, proxyPort, register, cleanup) {
  return new Promise((resolve, reject) => {
    const child = spawn(adapter, [String(id), String(proxyPort), String(size)], { stdio: ['ignore', 'pipe', 'pipe'] })
    cleanup.push(() => {
      if (child.exitCode === null) child.kill('SIGKILL')
    })
    child.on('error', reject)
    let log = ''
    child.stderr.on('data', data => { log += data })
    let result
    const lines = createInterface({ input: child.stdout })
    let bound = false
    lines.on('line', line => {
      try {
        if (!bound) {
          register(id, Number(line))
          bound = true
        } else result = JSON.parse(line)
      } catch (error) { reject(error) }
    })
    child.on('close', (code, signal) => {
      if (code !== 0 || !result) reject(new Error('Blood endpoint ' + id + ' exited ' + (signal || code) + ' ' + log))
      else resolve(result)
    })
  })
}

// Impair the first transmission of selected DATA sequence numbers only.
// ACK-only traffic and retransmissions always pass through the proxy.
function link() {
  const seen = new Set()
  let held = null
  let lost
  const stats = { dropped: 0, reordered: 0, duplicated: 0, recovered: false }
  function forward(packet, deliver) {
    if (!(packet[2] & 1)) return deliver(packet)
    const seq = packet.readUInt32LE(12)
    if (seen.has(seq)) {
      if (seq === lost) stats.recovered = true
      return deliver(packet)
    }
    seen.add(seq)
    if (seen.size === 1) {
      lost = seq
      stats.dropped++
      return
    }
    if (seen.size === 2) {
      held = packet
      return
    }
    deliver(packet)
    if (held) {
      deliver(held)
      held = null
      stats.reordered++
    }
    if (seen.size === 4) {
      deliver(packet)
      stats.duplicated++
    }
  }
  return { forward, stats }
}

async function exchange(a, b) {
  const proxy = createSocket('udp4')
  const cleanup = []
  const ports = new Map()
  const pending = []
  const links = [link(), link()]
  let timer
  const failure = Promise.withResolvers()
  function route(packet, from) {
    const id = packet.readUInt32LE(4)
    if (from.address !== host || from.port !== ports.get(3 - id) || !ports.has(id)) return
    links[id - 1].forward(packet, data => proxy.send(data, ports.get(id), host))
  }
  function register(id, port) {
    assert(Number.isInteger(port) && port > 0 && port <= 65535)
    ports.set(id, port)
    if (ports.size === 2) {
      for (const [packet, from] of pending) route(packet, from)
      pending.length = 0
    }
  }
  proxy.on('message', (packet, from) => {
    if (packet.length < 20 || packet[0] !== 255 || packet[1] !== 1) return
    if (ports.size === 2) route(packet, from)
    else if (pending.length < 1024) pending.push([packet, from])
    else failure.reject(new Error('startup queue exceeded'))
  })
  try {
    proxy.bind(0, host)
    await once(proxy, 'listening')
    proxy.on('error', failure.reject)
    const start = performance.now()
    const endpoints = [a, b].map((type, i) => {
      const open = type === 'js' ? jsEndpoint : bloodEndpoint
      return open(i + 1, proxy.address().port, register, cleanup)
    })
    timer = setTimeout(() => failure.reject(new Error('loopback exchange exceeded 15 seconds')), 15000)
    const results = await Promise.race([Promise.all(endpoints), failure.promise])
    const elapsed = Math.round(performance.now() - start)
    for (const [i, result] of results.entries()) {
      assert.equal(result.received, size)
      assert.equal(result.hash, createHash('sha256').update(payload(2 - i)).digest('hex'))
      assert(result.eof, 'missing graceful end')
      assert(result.blocked > 0, 'write backpressure did not engage')
      if ([a, b][i] === 'blood') assert(result.retransmissions > 0, 'missing Blood retransmission')
      assert.deepEqual(links[i].stats, { dropped: 1, reordered: 1, duplicated: 1, recovered: true })
    }
    console.log(a + ' ↔ ' + b, size + ' bytes each in ' + elapsed + ' ms, blocked writes', results.map(r => r.blocked))
  } finally {
    clearTimeout(timer)
    proxy.close()
    await Promise.all(cleanup.map(fn => fn()))
  }
}

for (const [a, b] of [['js', 'js'], ['blood', 'js'], ['js', 'blood'], ['blood', 'blood']]) {
  test(a + ' ↔ ' + b + ' | deterministic loss, reordering and duplication', { timeout: 20000 }, () => exchange(a, b))
}

test('invalid endpoints and oversized input rejected before binding', () => {
  for (const args of [['1', '12345', '1048577'], ['1', '65536', '1'], ['3', '12345', '1']]) {
    const result = spawnSync(adapter, args, { timeout: 3000 })
    assert.ifError(result.error)
    assert.equal(result.status, 2)
    assert.equal(result.stdout.length, 0)
  }
})
