import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { mkdtemp, realpath, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { createInterface } from 'node:readline'
import test from 'node:test'
import HyperDHT from 'hyperdht'
import z32 from 'z32'
import { verifyMessage } from '../../src/crypto.ts'

const cli = resolve(process.argv[2])
const host = '127.0.0.1'
const env = { PATH: '' }
const defaults = { httpPort: 0, pop3Port: 0, smtpPort: 0, bind: host }

function invoke(root, args, expected = 0, input) {
  const cmd = spawnSync(cli, [root, ...args], { env, input, encoding: 'utf8', timeout: 5000 })
  if (cmd.error) throw cmd.error
  assert.equal(cmd.status, expected, args[0] + ' ' + cmd.stderr)
  return args[0] === 'read' ? cmd.stdout : cmd.stdout.trimEnd()
}

function holdAccountLock(root) {
  const lock = spawnSync('python3', ['-c', [
    'import fcntl, os, sys, time',
    'fd = os.open(sys.argv[1], os.O_RDONLY)',
    'fcntl.flock(fd, fcntl.LOCK_EX)',
    'time.sleep(3)'
  ].join('\n'), root], { encoding: 'utf8', timeout: 5000 })
  assert.equal(lock.status, 0, lock.stderr)
}

async function until(fn, description, ms = 13000) {
  const end = Date.now() + ms
  do {
    const value = fn()
    if (value) return value
    await sleep(50)
  } while (Date.now() < end)
  assert.fail('Timed out waiting for ' + description())
}

function run(root, ...args) {
  const child = spawn(cli, [root, ...(args.length ? args : ['run'])], { env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
  const closed = once(child, 'close')
  const lines = []
  createInterface({ input: child.stdout }).on('line', line => lines.push(line))
  let error = ''
  child.stderr.setEncoding('utf8').on('data', data => { error += data })
  return {
    child, lines, closed,
    async expect(prefix) {
      return until(() => {
        assert.equal(child.exitCode, null, error)
        return lines.find(line => line.startsWith(prefix))
      }, () => prefix + ' after ' + JSON.stringify(lines) + ' ' + error)
    },
    async stop(interruptGroup = false) {
      if (child.exitCode === null && child.signalCode === null) {
        if (interruptGroup) process.kill(-child.pid, 'SIGINT')
        else child.kill('SIGTERM')
      }
      const [code] = await closed
      assert.equal(code, 0, error)
      assert.equal(error, '')
    }
  }
}

async function seedNode() {
  const socket = createSocket('udp4')
  socket.bind(0, host)
  await once(socket, 'listening')
  const { port } = socket.address()
  socket.close()
  await once(socket, 'close')
  const seed = HyperDHT.bootstrapper(port, host, { host, bootstrap: [], nodes: [] })
  await seed.fullyBootstrapped()
  assert.equal(seed.bootstrapNodes.length, 0)
  return seed
}

test('private configuration is atomic, offline by default and exclusively supervised', { timeout: 20000 }, async t => {
  const dir = await mkdtemp(join(await realpath(tmpdir()), 'quince-local-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'source.json')
  await writeFile(file, JSON.stringify(defaults))
  invoke(dir, ['configure', file])
  const config = invoke(dir, ['config'])
  assert.deepEqual(JSON.parse(config).bootstrap, [])
  assert.equal((await stat(join(dir, 'config.json'))).mode & 0o777, 0o600)
  for (const bad of [{ publicDht: true, bootstrap: [{ host, port: 1 }] }, { smtpPort: 99999 },
    { unknown: true }, { peers: { bad: 'no key' } }, { relay: { host, port: 123 } }]) {
    invoke(dir, ['configure', '-'], 1, JSON.stringify(bad))
    assert.equal(invoke(dir, ['config']), config)
  }
  const first = '1'.repeat(64)
  const second = '2'.repeat(64)
  for (const raw of [
    `{"peers":{"bob":"${first}","bob":"${second}"}}`,
    `{"peers":{"bob":"${first}","b\\u006fb":"${second}"}}`,
    `{"relay":{"host":"${host}","port":4242,"ownerport":4444,"publicKey":"${first}"}}`,
    `{"relay":{"host":"${host}","port":4242,"port":4444,"publicKey":"${first}"}}`,
    `{"bootstrap":[{"host":"${host}","port":42,"bad":true}]}`,
    `{"bootstrap":[{"host":"${host}","port":42,"port":43}]}`
  ]) {
    invoke(dir, ['configure', '-'], 1, raw)
    assert.equal(invoke(dir, ['config']), config)
  }
  const server = run(dir)
  try {
    await server.expect('{')
    invoke(dir, ['run'], 1)
    invoke(dir, ['configure', '-'], 1, '{}')
  } finally { await server.stop() }
  invoke(dir, ['configure', '-'], 0, '{}')
})

test('service retries by key, reuses registration and applies live contact revocation', { timeout: 50000 }, async t => {
  const base = await mkdtemp(join(await realpath(tmpdir()), 'quince-service-'))
  const seed = await seedNode()
  const a = join(base, 'sender')
  const b = join(base, 'recipient')
  const alice = invoke(a, ['init'])
  const bob = invoke(b, ['init'])
  const cfg = { ...defaults, bootstrap: [{ host, port: seed.port }] }
  const alias = z32.encode(Buffer.from(bob, 'hex'))
  invoke(a, ['configure', '-'], 0, JSON.stringify({ ...cfg, username: 'alice', peers: { bob: alias } }))
  invoke(b, ['configure', '-'], 0, JSON.stringify(cfg))
  invoke(a, ['enqueue', 'bob', 'Untrusted', 'decline'], 1)
  invoke(a, ['allow', bob])
  invoke(b, ['allow', alice])
  const sender = run(a)
  let receiver
  t.after(async () => {
    await Promise.all([sender.stop(), receiver?.stop()])
    await seed.destroy()
    await rm(base, { recursive: true, force: true })
  })
  await sender.expect('registered ')
  for (const command of ['send', 'worker', 'flush']) {
    const suffix = command === 'send' ? ['Concurrent', 'manual'] : []
    invoke(a, [command, bob, host, '1', ...suffix], 1)
  }
  assert.equal(invoke(a, ['queue']), '')
  const id = invoke(a, ['enqueue', 'bob', 'Test alias', 'body']).slice(7)
  await sender.expect('retry ' + id)
  assert.equal(invoke(a, ['queue']), id)
  receiver = run(b)
  await receiver.expect('registered ')
  await sender.expect('sent ' + id)
  assert(sender.lines.includes('route direct'))
  assert.equal(invoke(a, ['queue']), '')
  const mime = invoke(b, ['read', id])
  assert(verifyMessage(mime, alice).valid)
  assert(mime.includes('From: alice@' + alice))
  invoke(b, ['disallow', alice])
  const next = invoke(a, ['enqueue', alias, 'Retry', 'second']).slice(7)
  await sender.expect('retry ' + next)
  assert.equal(invoke(b, ['inbox']), id)
  invoke(b, ['allow', alice])
  await sender.expect('sent ' + next)
  assert.deepEqual(invoke(b, ['inbox']).split('\n').sort(), [id, next].sort())
  // An ordinary mail client supplies MIME, including a binary attachment.
  // Use stdin for credentials. The account replaces untrusted identity headers.
  const ports = JSON.parse(await sender.expect('{'))
  const delivery = spawnSync('python3', ['-I', '-c', `
import email.message, smtplib, sys
msg = email.message.EmailMessage()
msg['From'] = 'untrusted@example.org'
msg['To'] = 'user@bob.quincemail.com'
msg['Subject'] = 'Local submission'
msg.set_content('Message with attachment')
msg.add_attachment(bytes(range(256)), maintype='application', subtype='octet-stream', filename='payload.bin')
with smtplib.SMTP('127.0.0.1', int(sys.argv[1]), local_hostname='localhost', timeout=7) as smtp:
    smtp.login('alice', sys.stdin.read())
    assert smtp.send_message(msg) == {}
`, String(ports.smtp_port)], { input: invoke(a, ['token']), encoding: 'utf8', timeout: 10000 })
  assert.equal(delivery.status, 0, delivery.stderr)
  const third = await until(() => invoke(b, ['inbox']).split('\n').find(entry => entry !== id && entry !== next),
    () => 'delivery from local SMTP ' + JSON.stringify(sender.lines))
  await sender.expect('sent ' + third)
  const submitted = invoke(b, ['read', third])
  assert(verifyMessage(submitted, alice).valid)
  assert(submitted.includes('From: alice@' + alice))
  assert(!submitted.includes('untrusted@example.org'))
  assert(submitted.includes('filename="payload.bin"'))
  const encoded = submitted.split('Content-Transfer-Encoding: base64')[1].split('\r\n\r\n')[1].split('\r\n--')[0]
  assert.deepEqual(Buffer.from(encoded, 'base64'), Buffer.from(Array.from({ length: 256 }, (_, i) => i)))
  assert.equal(receiver.lines.filter(line => line.startsWith('registered ')).length, 1)
})

test('private native seed handles signed registrations, mail, withdrawal and JS lookups', { timeout: 50000 }, async t => {
  const base = await mkdtemp(join(await realpath(tmpdir()), 'quince-bootstrap-'))
  const a = join(base, 'first')
  const b = join(base, 'second')
  const c = join(base, 'seed')
  const alice = invoke(a, ['init'])
  const bob = invoke(b, ['init'])
  invoke(a, ['allow', bob])
  invoke(b, ['allow', alice])
  invoke(c, ['allow', alice])
  const server = run(c, 'bootstrap', host, '0')
  let sender, receiver, client
  t.after(async () => {
    try {
      await Promise.all([sender?.stop(), receiver?.stop()])
    } finally {
      if (client) await client.destroy()
      await server.stop()
      await rm(base, { recursive: true, force: true })
    }
  })
  const port = Number((await server.expect('bootstrap ')).split(' ')[1])
  const config = JSON.stringify({ ...defaults, bootstrap: [{ host, port }] })
  for (const root of [a, b]) invoke(root, ['configure', '-'], 0, config)
  sender = run(a)
  await sender.expect('registered ')
  receiver = run(b)
  const id = invoke(a, ['enqueue', bob, 'Private seed', 'No JS infrastructure']).slice(7)
  await sender.expect('retry ' + id)
  assert.equal(invoke(b, ['inbox']), '')
  invoke(c, ['allow', bob])
  await receiver.expect('registered ')
  await sender.expect('sent ' + id)
  assert.equal(invoke(a, ['queue']), '')
  assert.equal(invoke(b, ['inbox']), id)
  assert(verifyMessage(invoke(b, ['read', id]), alice).valid)
  // Only after peer-to-peer delivery, query the native server from stock JS.
  client = new HyperDHT({ host, port: [0, 0], bootstrap: [], nodes: [], firewalled: true, ephemeral: true })
  await client.fullyBootstrapped()
  const lookup = () => client.request({ target: HyperDHT.hash(Buffer.from(bob, 'hex')), command: 2 }, { host, port })
  const record = await lookup()
  assert.equal(record.value.subarray(0, 32).toString('hex'), bob)
  // The seed must retain its registration through a contact refresh that
  // exceeds the account lock budget and resume lookups on the same socket.
  holdAccountLock(c)
  assert.deepEqual((await lookup()).value, record.value)
  await receiver.stop(true)
  receiver = null
  assert.equal((await lookup()).value, null)
})

test('an in-flight worker retains ownership after supervisor death', { timeout: 35000 }, async t => {
  const base = await mkdtemp(join(await realpath(tmpdir()), 'quince-restart-'))
  const slow = createSocket('udp4')
  slow.bind(0, host)
  await once(slow, 'listening')
  const a = join(base, 'a')
  const b = join(base, 'b')
  const c = join(base, 'seed')
  const alice = invoke(a, ['init'])
  const bob = invoke(b, ['init'])
  invoke(a, ['allow', bob])
  invoke(b, ['allow', alice])
  for (const key of [alice, bob]) invoke(c, ['allow', key])
  const server = run(c, 'bootstrap', host, '0')
  let sender, receiver, crash
  t.after(async () => {
    slow.close()
    if (crash) await crash
    else await sender?.stop()
    await receiver?.stop()
    await server.stop()
    await rm(base, { recursive: true, force: true })
  })
  const port = Number((await server.expect('bootstrap ')).split(' ')[1])
  const config = JSON.stringify({ ...defaults, bootstrap: [{ host, port }] })
  invoke(b, ['configure', '-'], 0, config)
  receiver = run(b)
  await receiver.expect('registered ')
  invoke(a, ['configure', '-'], 0, JSON.stringify({
    ...defaults, bootstrap: [{ host, port }, { host, port: slow.address().port }]
  }))
  sender = run(a)
  await sender.expect('registered ')
  // The secondary seed intentionally leaves a mapping sample unanswered.
  // Stop the supervisor while its worker owns a real delivery attempt.
  const sampling = once(slow, 'message')
  const id = invoke(a, ['enqueue', bob, 'Restart', 'Only once']).slice(7)
  await sampling
  const exited = once(sender.child, 'exit')
  crash = sender.closed
  sender.child.kill('SIGKILL')
  await exited
  invoke(a, ['run'], 1)
  invoke(a, ['configure', '-'], 1, config)
  invoke(a, ['flush', bob, host, '1'], 1)
  await crash
  assert.equal(invoke(a, ['queue']), '')
  assert.equal(invoke(b, ['inbox']), id)
  invoke(a, ['configure', '-'], 0, config)
  const next = run(a)
  try {
    await next.expect('registered ')
    await receiver.expect('received direct')
    assert.equal(receiver.lines.filter(line => line === 'received direct').length, 1)
  } finally { await next.stop() }
})

test('queue summaries and startup stay bounded with large deferred messages', { timeout: 45000 }, async t => {
  const base = await mkdtemp(join(await realpath(tmpdir()), 'quince-backlog-'))
  const a = join(base, 'a')
  const b = join(base, 'b')
  const c = join(base, 'seed')
  const alice = invoke(a, ['init'])
  const bob = invoke(b, ['init'])
  invoke(a, ['allow', bob])
  invoke(c, ['allow', alice])
  const active = join(base, 'active')
  const recipient = invoke(active, ['init'])
  invoke(active, ['allow', alice])
  invoke(c, ['allow', recipient])
  const attachment = join(base, 'large.bin')
  await writeFile(attachment, Buffer.alloc(2 * 1024 * 1024))
  const ids = []
  for (let i = 0; i < 40; i++) {
    ids.push(invoke(a, ['enqueue', bob, 'Backlog', 'Deferred', attachment]).slice(7))
  }
  invoke(a, ['disallow', bob])
  if (process.platform === 'linux') {
    // The total MIME exceeds this address space. A metadata scan fits.
    const capped = spawnSync('python3', ['-c', [
      'import resource, os, sys',
      'resource.setrlimit(resource.RLIMIT_AS,(96*1024**2,)*2)',
      'os.execv(sys.argv[1],sys.argv[1:])'
    ].join('\n'), cli, a, 'queue'], { encoding: 'utf8', timeout: 8000 })
    assert.equal(capped.status, 0, capped.stderr)
    assert.deepEqual(capped.stdout.trim().split('\n'), ids.sort())
  }
  const server = run(c, 'bootstrap', host, '0')
  let sender, recipientService
  t.after(async () => {
    await sender?.stop()
    await recipientService?.stop()
    await server.stop()
    await rm(base, { recursive: true, force: true })
  })
  const port = Number((await server.expect('bootstrap ')).split(' ')[1])
  const config = JSON.stringify({ ...defaults, bootstrap: [{ host, port }] })
  invoke(a, ['configure', '-'], 0, config)
  invoke(active, ['configure', '-'], 0, config)
  recipientService = run(active)
  await recipientService.expect('registered ')
  sender = run(a)
  await sender.expect('registered ')
  for (let n = 0; n < 6; n++) {
    await sleep(100)
    assert.equal(invoke(a, ['contacts']), '')
    assert.deepEqual(invoke(a, ['queue']).split('\n'), ids.sort())
    assert.equal(sender.child.exitCode, null)
  }
  // Hold the account past an ordinary lock budget. Neither the
  // scheduler nor the contact refresh should tear down the service.
  holdAccountLock(a)
  invoke(a, ['allow', recipient])
  const id = invoke(a, ['enqueue', recipient, 'Backlog', 'Authorized', attachment]).slice(7)
  await sender.expect('sent ' + id)
  assert.equal(invoke(active, ['inbox']), id)
  assert.deepEqual(invoke(a, ['queue']).split('\n'), ids.sort())
})
