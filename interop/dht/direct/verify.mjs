import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import test from 'node:test'
import HyperDHT from 'hyperdht'

const require = createRequire(import.meta.url)
assert.equal(require('hyperdht/package.json').version, '6.29.0')
assert.equal(require('dht-rpc/package.json').version, '6.26.2')
assert.equal(require('udx-native/package.json').version, '1.19.2')
const adapter = process.argv[2]
assert(adapter, 'Usage: node verify.mjs PATH_TO_DHT_DIRECT')
const host = '127.0.0.1'

async function bootstrapper() {
  const temp = createSocket('udp4')
  temp.bind(0, host)
  await once(temp, 'listening')
  const { port } = temp.address()
  temp.close()
  await once(temp, 'close')
  return HyperDHT.bootstrapper(port, host, { host, bootstrap: [], nodes: [] })
}

async function listen(t, firewall, onconnection, discover) {
  const seed = discover ? await bootstrapper() : null
  let dht
  t.after(async () => {
    try { await dht?.destroy() } finally { await seed?.destroy() }
  })
  if (seed) {
    await seed.fullyBootstrapped()
    assert(seed.id)
    assert.equal(seed.address().host, host)
  }
  // A zero port range selects an ephemeral port. Numeric 0 would select 49737.
  const bootstrap = seed ? [{ host, port: seed.port }] : []
  dht = new HyperDHT({
    host, port: [0, 0], bootstrap, nodes: [], firewalled: !discover,
    ephemeral: true, connectionKeepAlive: false
  })
  await dht.fullyBootstrapped()
  const server = dht.createServer({ firewall, holepunch: false, shareLocalAddress: false }, onconnection)
  await server.listen()
  assert.equal(dht.bootstrapNodes.length, bootstrap.length)
  assert.equal(dht.io.serverSocket.address().host, host)
  assert.equal(dht.io.clientSocket.address().host, host)
  const serverPort = dht.address().port
  if (seed) {
    assert.notEqual(seed.port, serverPort)
    assert(server.relayAddresses.some(addr => addr.host === host && addr.port === seed.port))
  }
  return { port: seed ? seed.port : serverPort, key: server.publicKey, discover, serverPort }
}

async function run(t, { port, key, discover }, input, timeout = 5000, address = host) {
  const args = [address, String(port), key.toString('hex'), String(timeout)]
  if (discover) args.push('discover')
  const child = spawn(adapter, args, {
    signal: t.signal, timeout: timeout + 3000
  })
  const output = []
  const errors = []
  child.stdout.on('data', chunk => output.push(chunk))
  child.stderr.on('data', chunk => errors.push(chunk))
  const done = once(child, 'close')
  child.stdin.end(input)
  const [code, signal] = await done
  assert.equal(signal, null, 'the adapter exceeded its own deadline')
  return { code, output: Buffer.concat(output), error: Buffer.concat(errors).toString() }
}

async function verifyExchange(t, discover) {
  const request = randomBytes(32769)
  const reply = randomBytes(24577)
  const accepted = []
  const connections = []
  const received = []
  const errors = []
  function firewall(key, payload, from) {
    accepted.push({ key, payload, from })
    return from.host !== host
  }
  const endpoint = await listen(t, firewall, socket => {
    connections.push({
      key: socket.remotePublicKey,
      local: socket.rawStream.id,
      remote: socket.rawStream.remoteId,
      port: socket.rawStream.remotePort
    })
    socket.on('error', err => errors.push(err))
    socket.on('data', data => received.push(Buffer.from(data)))
    socket.on('end', () => socket.end(reply))
  }, discover)
  const result = await run(t, endpoint, request)
  assert.equal(result.code, 0, result.error)
  assert.deepEqual(errors, [])
  assert.equal(accepted.length, 1)
  assert.equal(connections.length, 1)
  const summary = JSON.parse(result.output)
  const { key, payload, from } = accepted[0]
  assert.equal(from.host, host)
  assert.equal(from.port, connections[0].port)
  assert.equal(payload.version, 1)
  assert.equal(payload.error, 0)
  assert.equal(payload.udx.version, 1)
  assert.equal(payload.udx.seq, 0)
  assert.equal(payload.udx.id, summary.local_id)
  assert.equal(payload.secretStream.version, 1)
  assert.deepEqual(key, connections[0].key)
  assert.equal(key.toString('hex'), summary.local_key)
  assert.equal(endpoint.key.toString('hex'), summary.remote_key)
  assert.equal(connections[0].local, summary.remote_id)
  assert.equal(connections[0].remote, summary.local_id)
  assert.equal(summary.remote_port, endpoint.serverPort)
  assert.deepEqual(Buffer.concat(received), request)
  assert.deepEqual(Buffer.from(summary.message, 'hex'), reply)
}

for (const discover of [false, true]) {
  const mode = discover ? 'rendezvous' : 'direct'
  test(mode + ' Noise IK, agreed UDX IDs and bidirectional encrypted records', { timeout: 10000 },
    t => verifyExchange(t, discover))

  test(mode + ' rejects a missing server identity', { timeout: 10000 }, async t => {
    let opened = 0
    const endpoint = await listen(t, () => false, () => opened++, discover)
    const wrong = HyperDHT.keyPair().publicKey
    const result = await run(t, { ...endpoint, key: wrong }, 'test')
    assert.equal(result.code, 4, result.error)
    assert.equal(result.output.length, 0)
    assert.equal(opened, 0)
  })
}

test('a server rejecting the client identity causes a bounded timeout', { timeout: 5000 }, async t => {
  const blocked = []
  let opened = 0
  const endpoint = await listen(t, key => {
    blocked.push(key)
    return true
  }, () => opened++)
  const result = await run(t, endpoint, 'test', 800)
  assert.equal(result.code, 3, result.error)
  assert.equal(result.output.length, 0)
  assert.equal(blocked.length, 1)
  assert.equal(opened, 0)
})

test('a silent peer gets at most three copies of one handshake and no plaintext', { timeout: 5000 }, async t => {
  const socket = createSocket('udp4')
  t.after(() => socket.close())
  socket.bind(0, host)
  await once(socket, 'listening', { signal: t.signal })
  const packets = []
  socket.on('message', data => packets.push(data))
  const endpoint = { port: socket.address().port, key: HyperDHT.keyPair().publicKey }
  const plain = randomBytes(64)
  const result = await run(t, endpoint, plain, 900)
  assert.equal(result.code, 3, result.error)
  assert.equal(result.output.length, 0)
  assert.equal(packets.length, 3)
  for (const packet of packets) {
    assert.equal(packet[0], 3)
    assert.deepEqual(packet, packets[0])
    assert.equal(packet.includes(plain), false)
  }
})

test('a silent bootstrap node cannot extend the connection deadline', { timeout: 5000 }, async t => {
  const socket = createSocket('udp4')
  t.after(() => socket.close())
  socket.bind(0, host)
  await once(socket, 'listening', { signal: t.signal })
  const seed = { port: socket.address().port, key: HyperDHT.keyPair().publicKey, discover: true }
  const result = await run(t, seed, 'test', 250)
  assert.equal(result.code, 3, result.error)
  assert.equal(result.output.length, 0)
})

test('adapter rejects alternate hosts, invalid ports and deadlines', { timeout: 5000 }, async t => {
  const key = HyperDHT.keyPair().publicKey
  for (const [address, port, deadline] of [['localhost', 1, 100], [host, 0, 100], [host, 1, 0]]) {
    const result = await run(t, { port, key }, undefined, deadline, address)
    assert.equal(result.code, 2, result.error)
    assert.equal(result.output.length, 0)
  }
})
