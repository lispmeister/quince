import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { createInterface } from 'node:readline'
import test from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import HyperDHT from 'hyperdht'

const require = createRequire(import.meta.url)
assert.equal(require('hyperdht/package.json').version, '6.29.0')
assert.equal(require('dht-rpc/package.json').version, '6.26.2')
const adapter = process.argv[2]
assert(adapter, 'Usage: node verify.mjs PATH_TO_DHT_MAINTAINED')
const host = '127.0.0.1'
const timeout = 18000

async function bind(port = 0) {
  const socket = createSocket('udp4')
  socket.bind(port, host)
  await once(socket, 'listening')
  return socket
}

async function seed(t, { nat = false, drop = false } = {}) {
  const temp = await bind()
  const { port } = temp.address()
  if (!nat) {
    temp.close()
    await once(temp, 'close')
  }
  const dht = HyperDHT.bootstrapper(port, host, {
    host, port: nat ? [0, 0] : port, bootstrap: [], nodes: []
  })
  t.after(() => dht.destroy())
  await dht.fullyBootstrapped()
  assert(dht.id)
  assert.equal(dht.bootstrapNodes.length, 0)
  assert.equal(dht.io.serverSocket.address().host, host)
  const inside = dht.io.serverSocket.address().port
  const trace = []
  const inbound = dht.onrequest.bind(dht)
  dht.onrequest = function (req) {
    if (drop && req.command === 2) {
      drop = false
      trace.push({ command: 'dropped', port: req.from.port })
      return
    }
    trace.push({ command: req.command, port: req.from.port })
    return inbound(req)
  }
  if (nat) {
    // The pinned JS seed advertises the public loopback socket. Give each
    // native socket a distinct, stable public-facing loopback port. Pass
    // every datagram unchanged, including the seed's signed transactions.
    const mappings = new Map()
    temp.on('message', async (msg, from) => {
      assert.equal(from.address, host)
      let mapping = mappings.get(from.port)
      if (!mapping) {
        mapping = bind().then(socket => {
          socket.on('message', async (packet, src) => {
            if (src.address === host && src.port === inside) {
              temp.send(packet, from.port, host)
              return
            }
            assert.equal(src.address, host)
            const other = await mappings.get(src.port)
            assert(other, 'only previously mapped native peers may send stream packets')
            other.send(packet, from.port, host)
          })
          return socket
        })
        mappings.set(from.port, mapping)
      }
      const socket = await mapping
      socket.send(msg, inside, host)
    })
    t.after(async () => {
      temp.close()
      for (const socket of mappings.values()) (await socket).close()
    })
  }
  return { dht, trace, host, port }
}

function start(t, mode, ...seeds) {
  const child = spawn(adapter, [mode, ...seeds.map(s => String(s.port))], { timeout: 15000 })
  t.after(() => { if (child.exitCode === null) child.kill() })
  const output = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  const errors = []
  child.stderr.on('data', data => errors.push(data))
  const done = once(child, 'close')
  return {
    async line(prefix) {
      const { value } = await output.next()
      assert(value, mode + ' exited without ' + prefix + ' ' + Buffer.concat(errors))
      const [tag, ...values] = value.split(' ')
      assert.equal(tag, prefix)
      return values
    },
    async exit(expected = 0) {
      const [code, signal] = await done
      assert.equal(signal, null)
      assert.equal(code, expected, mode + ': ' + Buffer.concat(errors))
    }
  }
}

async function until(condition) {
  for (let i = 0; i < 250; i++) {
    if (condition()) return
    await sleep(10)
  }
  assert.fail('timed out waiting for an observed DHT operation')
}

async function exchange(t, server, seeds, route, translated = false) {
  const client = start(t, 'dial', ...seeds)
  const [a, b] = await Promise.all([client.line('route'), server.line('route')])
  assert.equal(a[3], String(route.port))
  assert.equal(b[3], a[3])
  assert.equal(a[1], b[2])
  assert.equal(b[1], a[2])
  assert.equal(a[0] !== a[1], translated)
  assert.equal(b[0] !== b[1], translated)
  await Promise.all([client.exit(), server.exit()])
}

test('reannounce after port change, refresh while accepting, tolerate loss, then signed withdrawal', { timeout }, async t => {
  const a = await seed(t, { drop: true })
  const b = await seed(t)
  const server = start(t, 'replace', a, b)
  const [first] = await server.line('first')
  const [port, key, count] = await server.line('ready')
  assert.notEqual(first, port)
  assert.equal(count, '2')
  const target = HyperDHT.hash(Buffer.from(key, 'hex'))
  assert(a.trace.some(e => e.command === 'dropped'))
  for (const s of [a, b]) {
    assert.equal(s.dht._router.get(target).relay.port, Number(port))
    assert(s.trace.some(e => e.command === 4 && e.port === Number(first)))
    s.dht._router.delete(target)
  }
  await until(() => [a, b].every(s => s.dht._router.get(target)?.relay.port === Number(port)))
  await exchange(t, server, [b], b)
  for (const s of [a, b]) {
    assert(s.trace.some(e => e.command === 5 && e.port === Number(port)))
    assert(!s.dht._router.get(target))
  }
})

test('discover via two successive referrals with a silent seed and cyclic contacts', { timeout }, async t => {
  const a = await seed(t)
  const b = await seed(t)
  const c = await seed(t)
  const server = start(t, 'serve', c)
  await server.line('ready')
  a.dht.addNode(b)
  b.dht.addNode(a)
  b.dht.addNode(c)
  const silent = await bind()
  t.after(() => silent.close())
  await exchange(t, server, [silent.address(), a], c)
  for (const s of [a, b]) assert.equal(s.trace.filter(e => e.command === 2).length, 1)
})

test('both endpoints use observed NAT mappings through the real JavaScript relay', { timeout }, async t => {
  const s = await seed(t, { nat: true })
  const server = start(t, 'serve', s)
  await server.line('ready')
  await exchange(t, server, [s], s, true)
})

test('a maintained receiver repeats a lost handshake reply only for the same routed request', { timeout }, async t => {
  const s = await seed(t)
  const server = start(t, 'serve', s)
  const [port] = await server.line('ready')
  const inbound = s.dht.onrequest.bind(s.dht)
  const offers = []
  const replies = []
  s.dht.onrequest = req => {
    if (req.command !== 0) return inbound(req)
    const packet = { tid: req.tid, value: Buffer.from(req.value), port: req.from.port }
    if (req.from.port === Number(port)) {
      replies.push(packet)
      if (replies.length === 1) return // lose only the first FROM_SERVER
    } else {
      offers.push(packet)
      if (offers.length === 1) {
        const relay = req.relay.bind(req)
        req.relay = (value, to) => {
          relay(value, to)
          // A changed forwarded client endpoint on the same relay and
          // transaction must not elicit a reply ahead of the actual retry.
          const changed = Buffer.from(value)
          changed[changed.length - 1] ^= 1
          relay(changed, to)
          req.tid ^= 1
          relay(value, to)
        }
      }
    }
    return inbound(req)
  }
  await exchange(t, server, [s], s)
  assert.equal(offers.length, 2)
  assert.deepEqual(offers[1], offers[0])
  assert.equal(replies.length, 2)
  assert.deepEqual(replies[1], replies[0])
})

async function nativeSeed(t) {
  const process = start(t, 'seed')
  const [port] = await process.line('seed')
  return { host, port: Number(port) }
}

test('two native endpoints discover and connect via a native seed', { timeout }, async t => {
  const s = await nativeSeed(t)
  const server = start(t, 'serve', s)
  await server.line('ready')
  await exchange(t, server, [s], s)
})

// Exercise the upstream Noise, router, wire codecs and secure payloads
// independently of the native initiating implementation. The JS side owns
// its own session keys throughout, as it would in a normal connection.
async function javascriptInitiator(t, variant, createSeed) {
  const NoiseWrap = require('hyperdht/lib/noise-wrap')
  const SecurePayload = require('hyperdht/lib/secure-payload')
  const s = await createSeed(t)
  const server = start(t, 'probe', s)
  const [port, key] = await server.line('ready')
  const serverAddress = { host, port: Number(port) }
  const dht = new HyperDHT({
    host, port: [0, 0], bootstrap: [], nodes: [], firewalled: true,
    ephemeral: true, connectionKeepAlive: false
  })
  t.after(() => dht.destroy())
  await dht.fullyBootstrapped()
  const socket = dht.io.serverSocket
  const localAddress = { host, port: socket.address().port }
  assert.equal(socket.address().host, host)
  const remote = Buffer.from(key, 'hex')
  const target = HyperDHT.hash(remote)
  const wrap = new NoiseWrap(HyperDHT.keyPair(Buffer.alloc(32, 42)), remote)
  const noise = wrap.send({
    error: 0, firewall: 2, addresses4: [localAddress], addresses6: [],
    udx: { id: 101, seq: 0 }, secretStream: {}
  })
  const handshake = await dht._router.peerHandshake(target, { noise, socket }, s)
  assert.equal(handshake.relayed, true)
  assert.deepEqual(handshake.serverAddress, serverAddress)
  const remoteOffer = wrap.recv(handshake.noise)
  assert.equal(remoteOffer.error, 0)
  assert.equal(remoteOffer.holepunch.id, 499)
  assert.deepEqual(remoteOffer.holepunch.relays, [{
    peerAddress: serverAddress, relayAddress: { host, port: s.port }
  }])
  const payload = new SecurePayload(wrap.final().holepunchSecret)
  const probes = []
  socket.on('message', (message, src) => {
    if (message.length !== 1) return
    assert.deepEqual(Buffer.from(message), Buffer.from([0]))
    assert.equal(src.host, host)
    assert.equal(src.port, serverAddress.port)
    probes.push(src)
  })
  const initial = payload.encrypt({
    connected: false, punching: false, firewall: 2, error: 0, round: 0,
    addresses: [localAddress], remoteAddress: serverAddress, token: null, remoteToken: null
  })
  const first = await dht._router.peerHolepunch(target, {
    id: 499, payload: initial, peerAddress: serverAddress, socket
  }, s)
  const probe = payload.decrypt(first.payload)
  assert.equal(probe.error, 0)
  assert.equal(probe.round, 0)
  assert.equal(probe.punching, false)
  assert.equal(probe.token.length, 32)
  assert.equal(probe.remoteToken, null)
  assert.deepEqual(probe.addresses, [serverAddress])

  const challenge = payload.token(serverAddress)
  const echoed = Buffer.from(probe.token)
  if (variant === 'wrong echo') echoed[0] ^= 1
  const commit = payload.encrypt({
    connected: false, punching: true, firewall: 2, error: 0, round: 1,
    addresses: [localAddress], remoteAddress: null, token: challenge, remoteToken: echoed
  })
  const source = variant === 'changed source' ? dht.io.clientSocket : socket
  if (variant === 'changed source') {
    assert.equal(source.address().host, host)
    assert.notEqual(source.address().port, localAddress.port)
  }
  const session = dht.session()
  const result = dht._router.peerHolepunch(target, {
    id: 499, payload: commit, peerAddress: serverAddress, socket: source, session
  }, s)
  if (variant !== 'success') {
    const rejected = assert.rejects(result)
    await server.exit(5)
    session.destroy()
    await rejected
    assert.deepEqual(probes, [])
    return
  }
  const response = payload.decrypt((await result).payload)
  assert.equal(response.error, 0)
  assert.equal(response.round, 1)
  assert.equal(response.punching, true)
  assert.deepEqual(response.token, probe.token)
  assert.deepEqual(response.remoteToken, challenge)
  await until(() => probes.length > 0)
  await socket.send(Buffer.from([0]), serverAddress.port, host)
  await server.exit()
}

test('endpoint policy blocks a referral before any packet is sent to it', { timeout }, async t => {
  const a = await seed(t)
  const b = await seed(t)
  a.dht.addNode(b)
  const client = start(t, 'restricted', a)
  await client.exit(4)
  assert(a.trace.some(e => e.command === 2))
  assert(!b.trace.some(e => e.command === 2))
})

async function staleRegistration(t, expire) {
  const stale = await seed(t)
  const fresh = await seed(t)
  const unused = await bind()
  t.after(() => unused.close())
  const server = start(t, 'serve', fresh)
  const [port, key] = await server.line('ready')
  const target = HyperDHT.hash(Buffer.from(key, 'hex'))
  const { record } = fresh.dht._router.get(target)
  stale.dht._router.set(target, {
    relay: { host, port: unused.address().port }, record, onconnect: null, onholepunch: null
  })
  if (expire) {
    // Let FIND_PEER succeed, then expire the record before the real JS
    // router handles PEER_HANDSHAKE and replies with a null value.
    const handle = stale.dht.onrequest.bind(stale.dht)
    stale.dht.onrequest = req => {
      if (req.command === 0) stale.dht._router.delete(target)
      return handle(req)
    }
  }
  // Suppress the fresh seed's first FIND_PEER result to force the stale
  // route to win. The repeated lookup must still consider the fresh one.
  const inbound = fresh.dht.onrequest.bind(fresh.dht)
  let dropped = false
  fresh.dht.onrequest = req => {
    if (!dropped && req.command === 2 && req.from.port !== Number(port)) {
      dropped = true
      return
    }
    return inbound(req)
  }
  await exchange(t, server, [stale, fresh], fresh)
  assert(dropped)
  assert(stale.trace.some(e => e.command === 0))
  assert(fresh.trace.some(e => e.command === 0))
  if (expire) assert.equal(stale.trace.filter(e => e.command === 0).length, 1)
}

test('skip an earlier stale registration and try a fresh forwarding node', { timeout },
  t => staleRegistration(t, false))

test('try a fresh node after the first registration expires between lookup and handshake', { timeout },
  t => staleRegistration(t, true))

test('an authenticated denial stops negotiation even with another registered relay', { timeout }, async t => {
  const seeds = [await seed(t), await seed(t)]
  const server = start(t, 'serve', ...seeds)
  const [, , count] = await server.line('ready')
  assert.equal(count, '2')
  const client = start(t, 'denied', ...seeds)
  await Promise.all([client.exit(4), server.exit(4)])
  assert.equal(seeds.filter(s => s.trace.some(e => e.command === 0)).length, 1)
})

async function stockPeer(t, createSeed) {
  // The upstream NAT analyzer needs at least three consistent observations.
  const seeds = []
  for (let i = 0; i < 4; i++) seeds.push(await createSeed(t))
  const nodes = seeds.map(({ host, port }) => ({ host, port }))
  // dht-rpc can promote an ephemeral peer if a quick NAT ping beats
  // bootstrap. Loopback always permits that ping. Keep both endpoints
  // firewalled so this case must use a separate punch port.
  const dht = new HyperDHT({
    host, port: [0, 0], bootstrap: nodes, nodes, firewalled: true, quickFirewall: false,
    ephemeral: true, connectionKeepAlive: false
  })
  t.after(() => dht.destroy())
  await dht.fullyBootstrapped()
  assert.equal(dht.bootstrapNodes.length, nodes.length)
  assert.equal(dht.io.serverSocket.address().host, host)
  assert.equal(dht.io.clientSocket.address().host, host)
  assert.equal(dht.firewalled, true)
  assert.equal(dht.remoteAddress(), null)
  return { dht, seeds }
}

async function stockExchange(stream, initiator) {
  const expected = initiator ? 'response' : 'question'
  const received = []
  stream.on('data', data => received.push(Buffer.from(data)))
  const ended = once(stream, 'end')
  stream.end(initiator ? 'question' : 'response')
  await ended
  assert.equal(Buffer.concat(received).toString(), expected)
}

async function stockServer(t, createSeed) {
  const { dht, seeds } = await stockPeer(t, createSeed)
  const server = dht.createServer({ shareLocalAddress: false })
  const connected = once(server, 'connection')
  await server.listen(HyperDHT.keyPair(Buffer.alloc(32, 41)))
  const client = start(t, 'dial', ...seeds)
  const transfer = connected.then(([s]) => stockExchange(s, false))
  const [[, , remote]] = await Promise.all([client.line('route'), transfer, client.exit()])
  assert.notEqual(Number(remote), dht.io.clientSocket.address().port)
  await server.close()
  if (createSeed === seed) assert(seeds.some(s => s.trace.some(e => e.command === 1)))
}

async function stockClient(t, createSeed) {
  const { dht, seeds } = await stockPeer(t, createSeed)
  const server = start(t, 'serve', seeds[0])
  const [, key] = await server.line('ready')
  const stream = dht.connect(Buffer.from(key, 'hex'), {
    keyPair: HyperDHT.keyPair(Buffer.alloc(32, 42)), localConnection: false,
    relayAddresses: [{ host, port: seeds[0].port }]
  })
  const transfer = stockExchange(stream, true)
  const [[, , remote]] = await Promise.all([server.line('route'), transfer, server.exit()])
  assert.notEqual(Number(remote), dht.io.clientSocket.address().port)
  if (createSeed === seed) assert(seeds[0].trace.some(e => e.command === 1))
}

for (const [label, createSeed] of [['JS seed', seed], ['native seed', nativeSeed]]) {
  test(label + ' rejects unauthorized stream transfer at the receiver', { timeout }, async t => {
    const s = await createSeed(t)
    const server = start(t, 'serve', s)
    await server.line('ready')
    const client = start(t, 'denied', s)
    await Promise.all([client.exit(4), server.exit(4)])
  })
  for (const variant of ['success', 'wrong echo', 'changed source']) {
    test(label + ' with JavaScript secure-payload and native responder, ' + variant, { timeout },
      t => javascriptInitiator(t, variant, createSeed))
  }
  test(label + ' with native initiator and stock firewalled HyperDHT server', { timeout },
    t => stockServer(t, createSeed))
  test(label + ' with stock firewalled initiator on a separate authenticated punch port', { timeout },
    t => stockClient(t, createSeed))
}
