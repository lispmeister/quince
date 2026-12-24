import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import test from 'node:test'
import HyperDHT from 'hyperdht'

assert(process.argv[2], 'Usage: node interop/delivery/files.mjs PATH_TO_QUINCE')
const cli = resolve(process.argv[2])
const host = '127.0.0.1'
const chunk = 256 * 1024
const file = 'report.bin'
const options = { env: { PATH: '' }, timeout: 25000 }

function local(root, ...args) {
  const result = spawnSync(cli, [root, ...args], { ...options, encoding: 'utf8' })
  assert.ifError(result.error)
  assert.equal(result.status, 0, args[0] + ' ' + result.stderr)
  return result.stdout.trim()
}

function transfer(root) {
  const row = JSON.parse(local(root, 'transfers', '--all'))
  assert.match(row.id, /^[0-9a-f]{32}$/)
  return row
}

function start(t, root, ...args) {
  const child = spawn(cli, [root, ...args], { ...options, stdio: ['ignore', 'pipe', 'pipe'] })
  let errors = ''
  child.stderr.on('data', data => { errors += data })
  const exit = once(child, 'close')
  const stop = () => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
  }
  t.after(async () => { stop(); await exit })
  return { child, exit, stop, detail: () => args[0] + ' ' + errors }
}

async function listen(t, root) {
  const server = start(t, root, 'receive', host, '0')
  const lines = createInterface({ input: server.child.stdout })[Symbol.asyncIterator]()
  const port = Number((await lines.next()).value)
  assert(port > 0 && port <= 65535, server.detail())
  return { ...server, port }
}

async function offer(t, data) {
  const base = mkdtempSync(join(realpathSync(tmpdir()), 'quince-file-wire-'))
  t.after(() => rmSync(base, { recursive: true, force: true }))
  const a = join(base, 'sender')
  const b = join(base, 'recipient')
  const alice = local(a, 'init')
  const bob = local(b, 'init')
  local(a, 'allow', bob)
  local(b, 'allow', alice)
  writeFileSync(join(a, 'media', file), data, { mode: 0o600 })
  const server = await listen(t, b)
  const sent = local(a, 'send', bob, host, String(server.port), 'Report', 'quince:/media/' + file, '--file', file)
  assert.deepEqual(await server.exit, [0, null], server.detail())
  const message = local(b, 'inbox')
  assert.equal(sent, 'sent ' + message)
  const row = transfer(b)
  assert.equal(row.message, message)
  assert.equal(row.total, data.length)
  assert.equal(row.verified, 0)
  assert.equal(row.id, transfer(a).id)
  return { a, b, alice, bob, id: row.id, message, published: join(b, 'media', alice, file) }
}

// Count the unique encrypted bytes from the sender at the UDX boundary.
// No access to session keys or to file request plaintext is necessary.
async function throughProxy(t, { a, b, bob, id, published }, mode) {
  const server = await listen(t, a)
  const proxy = createSocket('udp4')
  proxy.bind(0, host)
  await once(proxy, 'listening')
  const sequences = new Set()
  let clientPort, dropped, releaseAt = 0
  const delayed = new Set()
  let recovered = false, killed = false, bytes = 0, stopped = false
  const stop = mode === 'revoke' || mode === 'cancel' || mode === 'cancel-sender'
  const client = start(t, b, 'fetch', id, host, String(proxy.address().port))
  proxy.on('message', (wire, from) => {
    if (killed || from.address !== host) return
    const sending = from.port === server.port
    if (!sending) {
      clientPort ??= from.port
      if (clientPort !== from.port) return
    }
    if (sending && wire.length >= 20 && wire[0] === 255 && wire[1] === 1 && (wire[2] & 1)) {
      const sequence = wire.readUInt32LE(12)
      if (mode === 'lose-receipt' && dropped === undefined && wire.length > 1000) {
        dropped = sequence
        return
      }
      if (sequence === dropped) recovered = true
      if (mode === 'stall' && bytes > 1.25 * chunk) return
      if (mode === 'paced' && sequences.has(sequence)) return
      if (!sequences.has(sequence)) bytes += wire.length - 20 - wire[3]
      sequences.add(sequence)
      if (mode === 'paced') {
        const now = performance.now()
        releaseAt = Math.max(now, releaseAt) + wire.length / 32 // 32 kB/s
        const timer = setTimeout(() => {
          delayed.delete(timer)
          proxy.send(wire, clientPort, host)
        }, releaseAt - now)
        delayed.add(timer)
        return
      }
      if (!stopped && stop && bytes > 1.5 * chunk) {
        // Hold the packet until revocation or cancellation completes.
        // Neither endpoint should start a third chunk.
        if (mode === 'revoke') local(a, 'disallow', bob)
        else local(mode === 'cancel-sender' ? a : b, 'transfers', 'cancel', id)
        stopped = true
      }
      // No new file data is sent after publication. Suppress the receipt
      // reply after the sender has durably processed it, before the client
      // can learn it succeeded. Both processes must restart from disk.
      if ((mode === 'interrupt' && bytes > 2.5 * chunk) ||
          (mode === 'lose-receipt' && existsSync(published))) {
        killed = true
        server.stop()
        client.stop()
        return
      }
    }
    if (clientPort) proxy.send(wire, sending ? clientPort : server.port, host)
  })
  try {
    const abort = mode === 'interrupt' || mode === 'lose-receipt'
    const expected = abort ? [null, 'SIGKILL'] : [stop || mode === 'stall' ? 1 : 0, null]
    assert.deepEqual(await client.exit, expected, client.detail())
    assert.deepEqual(await server.exit, expected, server.detail())
    assert.equal(killed, abort)
    if (mode === 'lose-receipt') assert(recovered, 'expected a UDX retransmission')
    assert.equal(stopped, stop)
    return bytes
  } finally {
    for (const timer of delayed) clearTimeout(timer)
    proxy.close()
  }
}

test('QFILE/1 restarts at the first missing chunk and retries a lost receipt without file data',
  { timeout: 45000 }, async t => {
    const bytes = randomBytes(6 * chunk + 53)
    const pair = await offer(t, bytes)
    const { a, b, published, message } = pair
    await throughProxy(t, pair, 'interrupt')
    assert.equal(transfer(b).verified, 2 * chunk)
    assert.equal(transfer(a).verified, 2 * chunk)
    assert(!existsSync(published))
    const remaining = bytes.length - 2 * chunk
    const transmitted = await throughProxy(t, pair, 'lose-receipt')
    assert(transmitted >= remaining && transmitted < remaining + 8192, 'unexpected resumed wire size ' + transmitted)
    assert.deepEqual(readFileSync(published), bytes)
    assert.equal(transfer(a).receipt, true)
    assert.equal(transfer(b).receipt, false)
    const replay = await throughProxy(t, pair, 'replay')
    assert(replay > 0 && replay < 1024, 'receipt retry should send only controls')
    assert.equal(transfer(b).receipt, true)
    assert.equal(local(b, 'inbox'), message)
    t.diagnostic('durable ' + 2 * chunk + ' B, missing ' + remaining + ' B, unique encrypted payload ' +
      transmitted + ' B, duplicate receipt exchange ' + replay + ' B')
  })

test('QFILE/1 rejects a bad chunk from the authenticated offer sender', { timeout: 20000 }, async t => {
  const original = randomBytes(31)
  const { a, b, alice, bob, id, published } = await offer(t, original)
  // Use only this disposable sender identity for an independent peer.
  const keyPair = HyperDHT.keyPair(Buffer.from(readFileSync(join(a, 'id'), 'utf8').slice(0, 64), 'hex'))
  assert.equal(keyPair.publicKey.toString('hex'), alice)
  const dht = new HyperDHT({ host, port: [0, 0], bootstrap: [], nodes: [], firewalled: true, ephemeral: true })
  let peer, request
  t.after(async () => { peer?.destroy(); await dht.destroy() })
  await dht.fullyBootstrapped()
  assert.equal(dht.bootstrapNodes.length, 0)
  const server = dht.createServer({
    holepunch: false, shareLocalAddress: false,
    firewall: (key, _, from) => from.host !== host || key.toString('hex') !== bob
  }, socket => {
    peer = socket
    socket.on('error', () => {})
    socket.write('220 test QFILE/1\r\n')
    socket.once('data', command => {
      request = Buffer.from(command)
      const corrupt = Buffer.from(original)
      corrupt[0] ^= 1
      socket.end(Buffer.concat([request, corrupt]))
    })
  })
  await server.listen(keyPair)
  const client = start(t, b, 'fetch', id, host, String(dht.address().port))
  const [code, signal] = await client.exit
  assert.equal(signal, null)
  assert.notEqual(code, 0)
  assert.deepEqual(request, Buffer.concat([Buffer.from('QFILE/1 ' + id), Buffer.alloc(4)]))
  assert.equal(transfer(b).verified, 0)
  assert.equal(transfer(b).state, 'failed')
  assert(!existsSync(published))
})

test('QFILE/1 refuses a different allowed peer even with an exact transfer ID', { timeout: 20000 }, async t => {
  const { a, alice, id } = await offer(t, randomBytes(31))
  const keyPair = HyperDHT.keyPair()
  local(a, 'allow', keyPair.publicKey.toString('hex'))
  const dht = new HyperDHT({
    host, port: [0, 0], keyPair, bootstrap: [], nodes: [], ephemeral: true, connectionKeepAlive: false
  })
  t.after(() => dht.destroy())
  await dht.fullyBootstrapped()
  assert.equal(dht.bootstrapNodes.length, 0)
  for (const op of [0, 0xffffffff]) {
    const server = await listen(t, a)
    const socket = dht.connect(Buffer.from(alice, 'hex'), {
      relayAddresses: [{ host, port: server.port }], localConnection: false
    })
    const exit = once(socket, 'close')
    const response = []
    let greeting
    socket.on('data', data => {
      if (greeting) {
        response.push(Buffer.from(data))
        return
      }
      greeting = data.toString('ascii')
      const command = Buffer.alloc(44)
      command.write('QFILE/1 ' + id)
      command.writeUInt32LE(op, 40)
      socket.end(command)
    })
    await exit
    assert.match(greeting, /^220 .* QFILE\/1\b/)
    assert.equal(Buffer.concat(response).toString('ascii'), 'QFILE/1 DENIED')
    assert.deepEqual(await server.exit, [1, null], server.detail())
    assert.equal(transfer(a).verified, 0)
    assert.equal(transfer(a).receipt, false)
  }
})

test('QFILE/1 sender revocation during a resume stops at the current chunk boundary',
  { timeout: 45000 }, async t => {
    const bytes = randomBytes(6 * chunk + 53)
    const pair = await offer(t, bytes)
    const { a, b, bob, id, published } = pair
    await throughProxy(t, pair, 'interrupt')
    const sent = await throughProxy(t, pair, 'revoke')
    assert(sent >= 2 * chunk && sent < 2 * chunk + 8192)
    assert.equal(transfer(a).state, 'blocked')
    assert.equal(transfer(b).state, 'blocked')
    assert.equal(transfer(b).verified, 4 * chunk)
    assert(!existsSync(published))
    local(a, 'allow', bob)
    local(b, 'transfers', 'resume', id)
    const resumed = await throughProxy(t, pair, 'resume')
    assert(resumed >= 2 * chunk && resumed < 2 * chunk + 8192)
    assert.deepEqual(readFileSync(published), bytes)
    assert.equal(transfer(b).receipt, true)
  })

test('QFILE/1 sender cancellation retires the in-flight pull without removing mail', { timeout: 20000 }, async t => {
  const pair = await offer(t, randomBytes(3 * chunk + 1))
  const sent = await throughProxy(t, pair, 'cancel-sender')
  assert(sent >= 2 * chunk && sent < 2 * chunk + 8192)
  assert.equal(transfer(pair.a).state, 'cancelled')
  assert.equal(transfer(pair.b).state, 'cancelled')
  assert.equal(transfer(pair.b).senderCancelled, true)
  assert(!existsSync(pair.published))
  assert.equal(local(pair.b, 'inbox'), pair.message)
})

test('QFILE/1 recipient cancellation discards the in-flight chunk', { timeout: 20000 }, async t => {
  const pair = await offer(t, randomBytes(3 * chunk + 1))
  const sent = await throughProxy(t, pair, 'cancel')
  assert(sent >= 2 * chunk && sent < 2 * chunk + 8192)
  assert.equal(transfer(pair.a).receipt, false)
  assert.equal(transfer(pair.b).state, 'cancelled')
  assert.equal(transfer(pair.b).verified, chunk)
  assert(!existsSync(pair.published))
  assert.equal(local(pair.b, 'inbox'), pair.message)
})


test('QFILE/1 times out an idle stream and finishes the remaining chunk over a slow link',
  { timeout: 45000 }, async t => {
    const bytes = randomBytes(2 * chunk)
    const pair = await offer(t, bytes)
    const before = performance.now()
    await throughProxy(t, pair, 'stall')
    const restart = performance.now()
    assert(restart - before >= 5800 && restart - before < 15000)
    assert.equal(transfer(pair.b).verified, chunk)
    assert.equal(transfer(pair.a).state, 'interrupted')
    const sent = await throughProxy(t, pair, 'paced')
    assert(performance.now() - restart > 7000)
    assert(sent >= chunk && sent < chunk + 4096)
    assert.deepEqual(readFileSync(pair.published), bytes)
    assert.equal(transfer(pair.b).receipt, true)
  })
