import Protomux from 'protomux'
import c from 'compact-encoding'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createSocket } from 'node:dgram'
import { EventEmitter, once } from 'node:events'
import { createRequire } from 'node:module'
import { createInterface } from 'node:readline'
import { setTimeout as pause } from 'node:timers/promises'
import test from 'node:test'
import HyperDHT from 'hyperdht'
import Noise from 'hyperdht/lib/noise-wrap.js'
import SecretStream from '@hyperswarm/secret-stream'
import relay from 'blind-relay'

const require = createRequire(import.meta.url)
for (const [name, version] of Object.entries({
  hyperdht: '6.29.0', 'blind-relay': '1.4.0', protomux: '3.10.1', 'udx-native': '1.19.2',
  '@hyperswarm/secret-stream': '6.9.1'
})) assert.equal(require(name + '/package.json').version, version)

const adapter = process.argv[2]
assert(adapter, 'usage: node verify.mjs PATH_TO_RELAY_MIXED')
const host = '127.0.0.1'
const pair = id => HyperDHT.keyPair(Buffer.alloc(32, id))
const token = Buffer.alloc(32, 7)
const key = pair(3).publicKey
const total = 32769 * 12

function launch(t, ...args) {
  const child = spawn(adapter, args.map(String), { timeout: 10000, stdio: ['pipe', 'pipe', 'inherit'] })
  const output = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  const status = once(child, 'close').then(([code, signal]) => code ?? signal)
  t.after(async () => {
    child.kill()
    await status
  })
  return { status, input: child.stdin, line: async () => (await output.next()).value }
}

async function nativeRelay(t, ...args) {
  const server = launch(t, ...args)
  const ports = (await server.line()).split(' ').map(Number)
  assert.equal(ports.length, 2)
  assert.notEqual(ports[0], ports[1])
  return {
    ports, status: server.status,
    async finish() {
      assert.equal(await server.status, 0)
      const [up, down, count] = (await server.line()).split(' ').map(Number)
      assert(up > total && down > total && count > 400)
    }
  }
}

async function localDHT(t, id, bootstrap = []) {
  const dht = new HyperDHT({
    host, port: [0, 0], keyPair: pair(id), bootstrap, nodes: [],
    firewalled: bootstrap.length === 0, ephemeral: true, connectionKeepAlive: false
  })
  t.after(() => dht.destroy())
  await dht.fullyBootstrapped()
  assert.equal(dht.bootstrapNodes.length, bootstrap.length)
  assert.equal(dht.address().host, host)
  return dht
}

async function jsRelay(t) {
  const reserve = createSocket('udp4')
  reserve.bind(0, host)
  await once(reserve, 'listening')
  const { port } = reserve.address()
  reserve.close()
  await once(reserve, 'close')
  const seed = HyperDHT.bootstrapper(port, host, { host, bootstrap: [], nodes: [] })
  await seed.fullyBootstrapped()
  const dht = await localDHT(t, 3, [{ host, port }])
  t.after(() => seed.destroy())
  const links = []
  const service = new relay.Server({ createStream: opts => dht.createRawStream({ ...opts, framed: true }) })
  const server = dht.createServer({
    firewall: (key, payload, from) => from.host !== host || ![1, 2].some(id => pair(id).publicKey.equals(key)),
    holepunch: false, shareLocalAddress: false
  }, socket => {
    socket.on('error', () => {}) // The paired data stream owns the control lifetime.
    const session = service.accept(socket, { id: socket.remotePublicKey })
    session.on('error', () => {})
    session.on('pair', (owner, actualToken, stream, id) => {
      assert.deepEqual(actualToken, token)
      links.push({ owner, key: socket.remotePublicKey, stream, id, endpoint: socket.rawStream.remotePort })
    })
  })
  await server.listen(pair(3))
  assert.deepEqual(server.publicKey, key)
  return {
    ports: [dht.address().port, dht.address().port], discovery: port,
    async finish() {
      assert.equal(links.length, 2)
      assert.notEqual(links[0].owner, links[1].owner)
      assert(!links[0].key.equals(links[1].key))
      for (const link of links) assert.equal(link.stream.remotePort, link.endpoint)
      for (let i = 0; i < 100 && [...service.sessions].length; i++) await pause(5)
      assert.equal([...service.sessions].length, 0)
      await service.close()
    }
  }
}

function nativePeer(t, id, port, owner, discovery, mismatch = false) {
  const child = launch(t, id, port, owner ? 'owner' : 'peer', ...(mismatch ? ['mismatch'] : []))
  return {
    offer: async () => Buffer.from(await child.line(), 'hex'),
    receive: wire => child.input.end(wire),
    status: child.status,
    async finish() {
      assert.equal(await child.status, 0)
      assert.equal(await child.line(), 'verified ' + total)
    }
  }
}

function payload(id, index) {
  const bytes = Buffer.alloc(32769)
  for (let i = 0; i < bytes.length; i++) bytes[i] = i * 13 + id * 31 + index * 3
  return bytes
}

// As in hyperdht/lib/{connect,server}.js, negotiate the peer's Noise
// handshake first. Then bind the paired raw stream to the control socket.
async function jsPeer(t, id, port, owner, discovery = port) {
  const dht = await localDHT(t, id)
  const raw = dht.createRawStream({ framed: true })
  raw.on('error', () => {})
  const remote = pair(3 - id).publicKey
  const noise = new Noise(pair(id), id === 1 ? remote : null)
  return {
    offer: async () => noise.send({
      version: 1, firewall: 2, error: 0, udx: { id: raw.id, seq: 0 }, secretStream: {},
      relayThrough: owner ? { publicKey: key, token } : null
    }),
    receive(wire) {
      const offer = noise.recv(wire)
      assert.deepEqual(noise.remotePublicKey, remote)
      assert.equal(offer.error, 0)
      assert.equal(offer.udx.version, 1)
      if (owner) assert.equal(offer.relayThrough, null)
      else {
        assert.deepEqual(offer.relayThrough.publicKey, key)
        assert.deepEqual(offer.relayThrough.token, token)
      }
    },
    async finish() {
      const handshake = noise.final()
      const socket = dht.connect(key, { relayAddresses: [{ host, port: discovery }], localConnection: false })
      socket.on('error', () => {})
      await once(socket, 'connect')
      assert.equal(socket.rawStream.remoteHost, host)
      assert.equal(socket.rawStream.remotePort, port)
      assert.deepEqual(socket.remotePublicKey, key)
      const client = relay.Client.from(socket, { id: socket.publicKey })
      const [remoteId] = await once(client.pair(owner, token, raw), 'data')
      const { remotePort, remoteHost } = socket.rawStream
      raw.on('close', () => socket.destroy())
      raw.connect(socket.rawStream.socket, remoteId, remotePort, remoteHost)
      const encrypted = new SecretStream(id === 1, raw, { handshake })
      const received = []
      const closed = once(encrypted, 'close')
      encrypted.on('data', data => received.push(Buffer.from(data)))
      for (let i = 0; i < 12; i++) encrypted.write(payload(id, i))
      encrypted.end()
      await closed
      assert.equal(received.length, 12)
      for (let i = 0; i < received.length; i++) assert.deepEqual(received[i], payload(3 - id, i))
    }
  }
}

async function negotiate(a, b) {
  b.receive(await a.offer())
  a.receive(await b.offer())
}

for (const [name, create, first, second, owner] of [
  ['native endpoints over JS blind relay', jsRelay, nativePeer, nativePeer, true],
  ['JS endpoints over native blind relay', nativeRelay, jsPeer, jsPeer, false],
  ['JS initiator and native responder over JS blind relay', jsRelay, jsPeer, nativePeer, false],
  ['native initiator and JS responder over native blind relay', nativeRelay, nativePeer, jsPeer, true],
  ['native endpoints over native blind relay', nativeRelay, nativePeer, nativePeer, false]
]) {
  test(name, { timeout: 12000 }, async t => {
    const service = await create(t)
    const a = await first(t, 1, service.ports[0], owner, service.discovery)
    const b = await second(t, 2, service.ports[1], !owner, service.discovery)
    await negotiate(a, b)
    await Promise.all([a.finish(), b.finish()])
    await service.finish()
  })
}

test('JS Protomux and Blood route corked interleaved writes with reversed channel numbers', async () => {
  const stream = new EventEmitter()
  const records = []
  stream.write = data => { records.push(Buffer.from(data)); return true }
  const mux = new Protomux(stream)
  const messages = []
  function channel(protocol, id) {
    const channel = mux.createChannel({ protocol, id, handshake: c.raw })
    const message = channel.addMessage({ onmessage: data => messages.push([protocol, data.toString()]) })
    channel.open(Buffer.from('hello'))
    return { channel, message }
  }
  mux.cork()
  const b = channel('quince-b', Buffer.of(3))
  const a = channel('quince-a', null)
  for (const [peer, payload] of [[a, 'foo'], [b, 'bar'], [a, 'qux']]) peer.message.send(Buffer.from(payload))
  mux.uncork()
  assert.equal(records.length, 1)
  const result = spawnSync(adapter, ['mux', records[0].toString('hex')], { timeout: 5000 })
  assert.equal(result.status, 0, String(result.stderr))
  for (const record of String(result.stdout).trim().split('\n')) stream.emit('data', Buffer.from(record, 'hex'))
  assert.deepEqual(messages, [['quince-a', 'foo'], ['quince-b', 'bar'], ['quince-a', 'qux']])
  assert.deepEqual(a.channel.handshake, Buffer.of(7))
  assert.deepEqual(b.channel.handshake, Buffer.of(8))
  assert(a.channel.closed && b.channel.closed && mux.isIdle())
})

test('different pairing tokens terminate both authenticated control connections', { timeout: 12000 }, async t => {
  const service = await nativeRelay(t)
  const a = nativePeer(t, 1, service.ports[0], true)
  const b = nativePeer(t, 2, service.ports[1], false, undefined, true)
  await negotiate(a, b)
  assert.deepEqual(await Promise.all([service.status, a.status, b.status]), [11, 13, 13])
})

async function openControl(t, id, port) {
  const dht = await localDHT(t, id)
  const socket = dht.connect(key, { relayAddresses: [{ host, port }], localConnection: false })
  socket.on('error', () => {})
  await once(socket, 'connect')
  const client = relay.Client.from(socket, { id: socket.publicKey })
  await once(client, 'open')
  return { client, socket, dht }
}

async function controlClient(t, id, port) {
  const { client, socket, dht } = await openControl(t, id, port)
  const raw = dht.createRawStream({ framed: true })
  raw.on('error', () => {})
  const [remoteId] = await once(client.pair(id === 1, token, raw), 'data')
  return { client, remoteId, socket }
}

for (const index of [0, 1]) {
  test(`port ${index + 1} opens and observes control EOF before its partner connects`, { timeout: 5000 }, async t => {
    const service = await nativeRelay(t)
    const { client, socket } = await openControl(t, index + 1, service.ports[index])
    client.pair(index === 0, token, { id: 5 }).on('error', () => {}).on('data', assert.fail)
    socket.end()
    assert.equal(await service.status, 13)
  })
}

test('a pending PAIR followed by EOF cancels both live controls without confirmation', { timeout: 5000 }, async t => {
  const service = await nativeRelay(t)
  const [a, b] = await Promise.all(service.ports.map((port, i) => openControl(t, i + 1, port)))
  const confirmations = []
  function request(client, owner, id) {
    client.pair(owner, token, { id }).on('error', () => {}).on('data', id => confirmations.push(id))
  }
  request(a.client, true, 5)
  await pause(30)
  a.socket.end()
  await pause(80)
  if (!b.client.closed) request(b.client, false, 6)
  assert.equal(await service.status, 13)
  await pause(30)
  assert.deepEqual(confirmations, [])
})

test('the second port accepts and retains a PAIR before the first connects', { timeout: 5000 }, async t => {
  const service = await nativeRelay(t)
  const b = await openControl(t, 2, service.ports[1])
  const paired = once(b.client.pair(false, token, { id: 6 }), 'data')
  await pause(30)
  const a = await openControl(t, 1, service.ports[0])
  await Promise.all([paired, once(a.client.pair(true, token, { id: 5 }), 'data')])
  a.client.unpair(token)
  assert.equal(await service.status, 13)
})

test('one-shot pairing retains its absolute deadline with one active control', { timeout: 5000 }, async t => {
  const service = await nativeRelay(t, 'absolute')
  const { client } = await openControl(t, 1, service.ports[0])
  client.pair(true, token, { id: 5 }).on('error', () => {}).on('data', assert.fail)
  assert.equal(await service.status, 10)
})

test('a timed relay can pair and deliver after the listener deadline', { timeout: 10000 }, async t => {
  const service = await nativeRelay(t, 'timed')
  const a = nativePeer(t, 1, service.ports[0], true)
  const b = nativePeer(t, 2, service.ports[1], false)
  b.receive(await a.offer())
  const offer = await b.offer()
  // B can connect now. Withhold A's Noise reply until the one-second
  // accept deadline has passed, within B's five-second session budget.
  await pause(1250)
  a.receive(offer)
  await service.finish()
  await Promise.all([a.finish(), b.finish()])
})

test('relay ignores unrelated source ports and stream IDs then honors authenticated unpair', { timeout: 12000 }, async t => {
  const service = await nativeRelay(t)
  const [a, b] = await Promise.all(service.ports.map((port, index) => controlClient(t, index + 1, port)))
  const wrong = createSocket('udp4')
  t.after(() => wrong.close())
  wrong.bind(0, host)
  await once(wrong, 'listening')
  const destroy = Buffer.alloc(20)
  destroy.set([255, 1, 16])
  destroy.writeUInt32LE(a.remoteId, 4)
  await new Promise(resolve => wrong.send(destroy, service.ports[0], host, resolve))
  let unknown = (a.remoteId + 1) >>> 0
  if (unknown === a.socket.rawStream.remoteId) unknown = (unknown + 1) >>> 0
  destroy.writeUInt32LE(unknown, 4)
  await a.socket.rawStream.socket.send(destroy, service.ports[0], host)
  await pause(40)
  assert(!a.client.closed && !b.client.closed)
  a.client.unpair(token)
  assert.equal(await service.status, 13)
})

test('cancelling the sole pending request stops the relay while its other client is idle', { timeout: 5000 }, async t => {
  const service = await nativeRelay(t)
  const [{ client }] = await Promise.all(service.ports.map((port, i) => openControl(t, i + 1, port)))
  client.pair(true, token, { id: 5 }).on('error', () => {}).on('data', assert.fail)
  await pause(30)
  client.unpair(token)
  assert.equal(await service.status, 13)
})

// One private UDP mapping per client. Keep relay data and control on the
// same socket so losing or delaying a packet does not change the endpoint.
async function relayProxy(t, port, forward) {
  const proxy = createSocket('udp4')
  let remote
  proxy.bind(0, host)
  await once(proxy, 'listening')
  t.after(() => proxy.close())
  proxy.on('message', (packet, from) => {
    if (from.address !== host) return
    const reply = from.port === port
    if (!reply) remote ??= from.port
    if (!remote || (!reply && from.port !== remote)) return
    forward(packet, reply, () => proxy.send(packet, reply ? remote : port, host))
  })
  return proxy.address().port
}

test('a live control retries two lost handshake replies before its partner connects', { timeout: 5000 }, async t => {
  const service = await nativeRelay(t)
  const replies = []
  const retry = Promise.withResolvers()
  const proxy = await relayProxy(t, service.ports[1], (packet, reply, send) => {
    if (reply && packet[0] !== 255) {
      replies.push(packet)
      if (replies.length < 3) return
      retry.resolve()
    }
    send()
  })
  const a = nativePeer(t, 1, service.ports[0], true)
  const b = nativePeer(t, 2, proxy, false)
  b.receive(await a.offer())
  const offer = await b.offer()
  await retry.promise
  a.receive(offer)
  await Promise.all([a.finish(), b.finish()])
  await service.finish()
  assert.equal(replies.length, 3)
  assert.deepEqual(replies[1], replies[0])
  assert.deepEqual(replies[2], replies[0])
})

async function reorderFinalAck(t, dropResets) {
  const service = await nativeRelay(t)
  const acked = [false, false]
  let delayed = false
  let dropped = 0
  const peers = await Promise.all(service.ports.map(async (port, i) => {
    let finAck, timer
    t.after(() => clearTimeout(timer))
    const proxy = await relayProxy(t, port, (packet, reply, send) => {
      const udx = packet.length >= 20 && packet[0] === 255 && packet[1] === 1
      if (!reply) {
        if (udx && (packet[2] & 2)) finAck = (packet.readUInt32LE(12) + 1) >>> 0
        if (dropResets && udx && (packet[2] & 16)) {
          dropped++
          return
        }
        return send()
      }
      // The fixture uses data stream IDs 4001 and 4002. Delay the final
      // standalone acknowledgment while passing all control traffic through.
      if (udx && packet.readUInt32LE(4) === 4001 + i && packet.readUInt32LE(16) === finAck) {
        acked[i] = true
        if (packet[2] === 0 && acked.every(Boolean) && !delayed) {
          delayed = true
          timer = setTimeout(send, 25)
          return
        }
      }
      send()
    })
    return nativePeer(t, i + 1, proxy, i === 0)
  }))
  await negotiate(...peers)
  await Promise.all(peers.map(peer => peer.finish()))
  await service.finish()
  assert(delayed)
  if (dropResets) assert(dropped > 0)
}

test('a delayed final data ACK reaches its peer before control teardown', { timeout: 5000 }, async t => {
  await reorderFinalAck(t, false)
})

test('the relay bounds its final drain when client control resets are lost', { timeout: 5000 }, async t => {
  await reorderFinalAck(t, true)
})
