import z32 from "z32"
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { access, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { createSocket } from 'node:dgram'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import test from 'node:test'
import HyperDHT from 'hyperdht'
import Noise from 'hyperdht/lib/noise-wrap.js'
import { verifyMessage } from '../../src/crypto.ts'

const cli = resolve(process.argv[2])
const host = '127.0.0.1'
// No JavaScript executable, configuration or external services in the child environment.
const options = { timeout: 15000, env: { PATH: '' } }
const idPattern = /^[a-f0-9]{32}$/

function execute(root, args, expected = 0, env = {}) {
  const result = spawnSync(cli, [root, ...args], {
    ...options, env: { ...options.env, ...env }, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024
  })
  if (result.error) throw result.error
  assert.equal(result.status, expected, args[0] + ' ' + result.stderr)
  return args[0] === 'read' ? result.stdout : result.stdout.trimEnd()
}

function start(t, root, args, env = {}) {
  const child = spawn(cli, [root, ...args], { ...options, env: { ...options.env, ...env } })
  const status = once(child, 'close').then(([code, signal]) => code ?? signal)
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  const next = async () => {
    const { done, value } = await lines.next()
    assert(!done, args[0] + ' exited before readiness')
    return value
  }
  child.stderr.resume()
  t.after(() => child.kill())
  return { status, next }
}

async function setup(t) {
  const base = await mkdtemp(join(await realpath(tmpdir()), 'quince-native-'))
  t.after(() => rm(base, { recursive: true, force: true }))
  const a = join(base, 'sender')
  const b = join(base, 'recipient')
  const alice = execute(a, ['init'])
  const bob = execute(b, ['init'])
  assert.match(alice, /^[a-f0-9]{64}$/)
  assert.notEqual(alice, bob)
  assert.equal(execute(a, ['init']), alice)
  const id = execute(b, ['init-z32'])
  assert.equal(id, z32.encode(Buffer.from(bob, 'hex')))
  execute(a, ['allow', 'pear://' + id + '/mail'])
  assert.equal(execute(a, ['contacts']), bob)
  execute(b, ['allow', alice])
  return { a, b, alice, bob, base }
}

async function silent(t) {
  const socket = createSocket('udp4')
  socket.bind(0, host)
  await once(socket, 'listening')
  t.after(() => socket.close())
  return String(socket.address().port)
}

test('direct authenticated SMTP delivers binary attachments and dot-only lines', async t => {
  const { a, b, alice, bob, base } = await setup(t)
  const bytes = randomBytes(384 * 1024 + 1)
  const file = join(base, 'payload.bin')
  await writeFile(file, bytes)
  const listener = start(t, b, ['receive', host, '0'])
  const status = execute(a, ['send', bob, host, await listener.next(), 'Subject', 'Hello\n.\n..world', file])
  assert.equal(await listener.status, 0)
  const id = execute(b, ['inbox'])
  assert.match(id, idPattern)
  assert.equal(status, 'sent ' + id)
  const raw = execute(b, ['read', id])
  assert(verifyMessage(raw, alice).valid)
  assert.match(raw, /Hello\r\n\.\r\n\.\.world/)
  const data = raw.split('Content-Transfer-Encoding: base64\r\n\r\n')[1].split('\r\n--')[0]
  assert.deepEqual(Buffer.from(data, 'base64'), bytes)
  assert.equal(execute(a, ['queue']), '')
  assert.equal(execute(a, ['inbox']), '')
})

test('revocation blocks delivery and a restarted worker retries the durable job', async t => {
  const { a, b, alice, bob } = await setup(t)
  const server = start(t, b, ['receive', host, '0'])
  const port = await server.next()
  execute(b, ['disallow', alice])
  const result = execute(a, ['send', bob, host, port, 'retry', 'survives restart'], 75)
  assert.equal(await server.status, 1)
  const id = execute(a, ['queue'])
  assert.match(id, idPattern)
  assert.equal(result, 'queued ' + id)
  assert.equal(execute(b, ['inbox']), '')
  execute(b, ['allow', alice])
  const retry = start(t, b, ['receive', host, '0'])
  const worker = start(t, a, ['worker', bob, host, await retry.next()])
  assert.equal(await worker.next(), 'sent ' + id)
  assert.equal(await retry.status, 0)
  assert.equal(execute(b, ['inbox']), id)
  assert.equal(execute(a, ['queue']), '')
  execute(a, ['disallow', bob])
  assert.equal(await worker.status, 1)
  execute(a, ['enqueue', bob, 'denied', 'denied'], 1)
  assert.equal(execute(a, ['queue']), '')
})

test('a silent direct route falls back to an authorized encrypted relay', async t => {
  const { a, b, alice, bob, base } = await setup(t)
  const relay = join(base, 'relay')
  const key = execute(relay, ['init'])
  const service = start(t, relay, ['relay', host, '0', '0'])
  const [first, second] = (await service.next()).split(' ')
  for (const peer of [alice, bob]) execute(relay, ['allow', peer])
  const config = {
    QUINCE_RELAY_KEY: key, QUINCE_RELAY_HOST: host,
    QUINCE_RELAY_TOKEN: execute(a, ['pair-token'])
  }
  const receiver = start(t, b, ['relay-receive', alice], { ...config, QUINCE_RELAY_PORT: first })
  const result = execute(a, ['send', bob, host, await silent(t), 'fallback', 'relayed mail'],
    0, { ...config, QUINCE_RELAY_PORT: second })
  assert.equal(await service.status, 0)
  assert.match(await service.next(), /^forwarded [1-9]\d* packets$/)
  assert.equal(await receiver.status, 0)
  const id = execute(b, ['inbox'])
  assert.equal(result, 'sent ' + id)
  const raw = execute(b, ['read', id])
  assert(verifyMessage(raw, alice).valid)
  assert.match(raw, /relayed mail\r\n$/)
  assert.equal(execute(relay, ['inbox']), '')
})

test('a live relay checks each control key when it arrives', { timeout: 10000 }, async t => {
  const root = await mkdtemp(join(await realpath(tmpdir()), 'quince-relay-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const key = Buffer.from(execute(root, ['init']), 'hex')
  const first = HyperDHT.keyPair()
  const second = HyperDHT.keyPair()
  execute(root, ['allow', second.publicKey.toString('hex')])
  const service = start(t, root, ['relay-serve', host, '0', '0'])
  const [a, b] = (await service.next()).split(' ').map(Number)
  const dht = new HyperDHT({ host, port: [0, 0], bootstrap: [], nodes: [], ephemeral: true })
  t.after(() => dht.destroy())
  await dht.fullyBootstrapped()
  // Inspect the authenticated decision itself. A subsequent SMTP refusal
  // or a timeout would not prove the control handshake was denied.
  async function handshake(pair, port) {
    const wrap = new Noise(pair, key)
    const noise = wrap.send({ error: 0, firewall: 2, udx: { id: 101, seq: 0 }, secretStream: {} })
    const reply = await dht._router.peerHandshake(HyperDHT.hash(key), { noise }, { host, port })
    return wrap.recv(reply.noise).error
  }
  execute(root, ['allow', first.publicKey.toString('hex')])
  assert.equal(await handshake(first, a), 0)
  execute(root, ['disallow', second.publicKey.toString('hex')])
  assert.equal(await handshake(second, b), 1)
})

test('help and invalid commands leave no account or private keys behind', async t => {
  const base = await mkdtemp(join(await realpath(tmpdir()), 'quince-invalid-'))
  t.after(() => rm(base, { recursive: true, force: true }))
  const root = join(base, 'absent')
  assert.match(execute(root, ['--help']), /^Usage: quince ROOT COMMAND/)
  await assert.rejects(access(root), { code: 'ENOENT' })
  for (const args of [['typo'], ['receive'], ['worker'], ['allow', 'bad'], ['agent', '-1', '0']]) {
    execute(root, args, 2)
    await assert.rejects(access(root), { code: 'ENOENT' })
  }
})

test('an idle server accepts the first send after a grant and refreshes between jobs', async t => {
  const { a, b, alice, bob } = await setup(t)
  const reserve = createSocket('udp4')
  reserve.bind(0, host)
  await once(reserve, 'listening')
  const port = String(reserve.address().port)
  reserve.close()
  await once(reserve, 'close')
  execute(b, ['disallow', alice])
  const server = start(t, b, ['serve', host, port])
  assert.equal(await server.next(), port)
  execute(b, ['allow', alice])
  const ids = ['one', 'two'].map(text =>
    execute(a, ['enqueue', bob, 'Queued', text]).split(' ')[1])
  const sent = execute(a, ['flush', bob, host, port])
  assert.deepEqual(sent.split('\n').sort(), ids.map(id => 'sent ' + id).sort())
  assert.deepEqual(execute(b, ['inbox']).split('\n').sort(), ids.sort())
  assert.equal(execute(a, ['queue']), '')
  execute(b, ['disallow', alice])
  execute(a, ['send', bob, host, port, 'Revoked', 'blocked'], 75)
  assert.deepEqual(execute(b, ['inbox']).split('\n').sort(), ids)
})
