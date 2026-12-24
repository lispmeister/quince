import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { get } from 'node:http'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import test from 'node:test'
import crypto from 'hypercore-crypto'

const cli = process.argv[2]
assert(cli, 'Usage: node verify.mjs PATH_TO_QUINCE')
const host = '127.0.0.1'
const env = { PATH: '' }

function run(root, ...args) {
  const proc = spawnSync(cli, [root, ...args], { encoding: 'utf8', timeout: 10000, env })
  if (proc.error) throw proc.error
  assert.equal(proc.status, 0, args[0] + ' ' + proc.stderr)
  return proc.stdout.trim()
}

async function start(t, root, ...args) {
  const child = spawn(cli, [root, ...args], { stdio: ['ignore', 'pipe', 'inherit'], timeout: 30000, env })
  const exit = once(child, 'close')
  const lines = createInterface({ input: child.stdout })
  async function stop() {
    if (child.exitCode === null) child.kill()
    await exit
  }
  t.after(stop)
  const [line] = await Promise.race([
    once(lines, 'line', { signal: t.signal }),
    exit.then(([code]) => { throw Error(args[0] + ' exited during startup with code ' + code) })
  ])
  return { line, exit, stop }
}

async function serve(t, root, token) {
  const { line, stop } = await start(t, root, 'agent', '0', '0')
  const { http_port: port, pop_port: pop } = JSON.parse(line)
  assert(port > 0 && pop > 0 && pop !== port)
  const url = 'http://' + host + ':' + port + '/api/'
  const headers = { Authorization: 'Bearer ' + token }
  async function request(path, status = 200, method = 'GET', body) {
    const response = await fetch(url + path, {
      method, headers: { ...headers, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body), signal: AbortSignal.timeout(5000)
    })
    const text = await response.text()
    assert.equal(response.status, status, path + ' ' + text.slice(0, 128))
    if (path.endsWith('/raw')) {
      assert.equal(response.headers.get('content-type'), 'message/rfc822')
      return text
    }
    return JSON.parse(text)
  }
  async function events(last) {
    const req = get(url + 'events', {
      headers: last ? { ...headers, 'Last-Event-ID': last } : headers
    })
    t.after(() => req.destroy())
    const [stream] = await once(req, 'response', { signal: t.signal })
    assert.equal(stream.statusCode, 200)
    assert.equal(stream.headers['content-type'], 'text/event-stream')
    const lines = createInterface({ input: stream })[Symbol.asyncIterator]()
    async function next(kind) {
      const fields = {}
      while (true) {
        const { value, done } = await lines.next()
        assert(!done, 'SSE ended early')
        if (value === '' && fields.event) break
        const separator = value.indexOf(': ')
        if (separator > 0) fields[value.slice(0, separator)] = value.slice(separator + 2)
      }
      assert.equal(fields.event, kind)
      return { id: fields.id, data: JSON.parse(fields.data) }
    }
    return { next, close: () => req.destroy() }
  }
  return { url, pop, request, events, stop }
}

async function login(t, port, token) {
  const socket = connect({ host, port })
  t.after(() => socket.destroy())
  socket.setTimeout(5000, () => socket.destroy())
  const lines = createInterface({ input: socket, crlfDelay: Infinity })[Symbol.asyncIterator]()
  async function read() {
    const line = await lines.next()
    assert(!line.done, 'POP3 connection ended early')
    return line.value
  }
  async function command(text, expect = /^\+OK/) {
    socket.write(text + '\r\n')
    const response = await read()
    assert.match(response, expect)
    return response
  }
  async function multi(text) {
    await command(text)
    const result = []
    while (true) {
      const line = await read()
      if (line === '.') return result
      result.push(line.startsWith('..') ? line.slice(1) : line)
    }
  }
  assert.match(await read(), /^\+OK .*POP3/)
  await command('STAT', /^-ERR/)
  await command('USER user')
  await command('PASS not-the-token', /^-ERR/)
  await command('USER user')
  await command('PASS ' + token)
  return { command, multi, close: () => socket.destroy() }
}

test('loopback agent shares durable signed mail with the peer CLI', { timeout: 30000 }, async t => {
  const tmp = await mkdtemp(join(tmpdir(), 'quince-agent-'))
  const alice = join(tmp, 'alice')
  const bob = join(tmp, 'bob')
  const aliceKey = run(alice, 'init')
  const bobKey = run(bob, 'init')
  const token = run(alice, 'token')
  assert.match(token, /^[a-f0-9]{64}$/)
  assert.notEqual(token, aliceKey)
  const service = await serve(t, alice, token)
  t.after(() => rm(tmp, { recursive: true, force: true }))
  for (const [path, headers] of [['inbox', {}], ['events', { Authorization: 'Bearer wrong' }]]) {
    const response = await fetch(service.url + path, { headers, signal: AbortSignal.timeout(5000) })
    assert.equal(response.status, 401)
    await response.text()
  }
  assert.equal((await service.request('identity')).publicKey, aliceKey)
  assert.equal((await service.request('inbox')).total, 0)
  const mail = { to: 'user@' + bobKey + '.quincemail.com', subject: 'Café', body: 'Queued ✉' }
  await service.request('send', 422, 'POST', mail)
  run(alice, 'allow', bobKey)
  run(bob, 'allow', aliceKey)
  const events = await service.events()
  const queued = await service.request('send', 202, 'POST', mail)
  assert.equal(queued.queued, true)
  assert.equal(run(alice, 'queue'), queued.id)
  const queuedEvent = await events.next('message.queued')
  assert.equal(queuedEvent.data.id, queued.id)
  const record = await readFile(join(alice, 'queue', queued.id + '.msg'))
  // The pending record starts with the recipient (64 hex bytes) and two u64s.
  assert.equal(record.subarray(0, 64).toString(), bobKey)
  const mime = record.subarray(80).toString()
  const signature = mime.match(/^X-Quince-Signature: ([a-f0-9]{128})\r?$/m)
  assert(signature)
  const digest = crypto.hash(Buffer.from(mime.slice(mime.indexOf('\r\n\r\n') + 4)))
  assert(crypto.verify(digest, Buffer.from(signature[1], 'hex'), Buffer.from(aliceKey, 'hex')))
  assert(mime.endsWith(mail.body))

  const deliver = async subject => {
    const peer = await start(t, alice, 'receive', host, '0')
    assert(Number(peer.line) > 0)
    run(bob, 'send', aliceKey, host, peer.line, subject, 'Hello\n.\n..dots\nlast')
    assert.deepEqual(await peer.exit, [0, null])
    return run(alice, 'inbox')
  }
  const id = await deliver('Incoming')
  const received = await events.next('message.received')
  assert.equal(received.data.id, id)
  events.close()
  const replay = await service.events(queuedEvent.id)
  assert.deepEqual(await replay.next('message.received'), received)
  replay.close()
  const page = await service.request('inbox?limit=1&offset=0')
  assert.equal(page.total, 1)
  assert.equal(page.messages[0].id, id)
  assert.equal(page.messages[0].senderPubkey, bobKey)
  assert.equal(page.messages[0].subject, 'Incoming')
  const raw = await service.request('inbox/' + id + '/raw')
  assert.equal((await service.request('inbox/' + id)).body, raw)
  assert.equal(raw.trim(), run(alice, 'read', id))
  await service.stop()

  assert.equal(run(alice, 'token'), token)
  const restarted = await serve(t, alice, token)
  assert.equal((await restarted.request('queue')).messages[0].id, queued.id)
  assert.equal(await restarted.request('inbox/' + id + '/raw'), raw)
  const pop = await login(t, restarted.pop, token)
  assert.match(await pop.command('STAT'), /^\+OK 1 /)
  assert.deepEqual(await pop.multi('UIDL'), ['1 ' + id])
  assert.deepEqual(await pop.multi('LIST'), ['1 ' + Buffer.byteLength(raw)])
  assert.equal((await pop.multi('RETR 1')).join('\r\n'), raw.replace(/\r\n$/, ''))
  await pop.command('DELE 1')
  await pop.command('RETR 1', /^-ERR/)
  await pop.command('RSET')
  assert.match(await pop.command('UIDL 1'), new RegExp('^\\+OK 1 ' + id + '$'))
  await pop.command('DELE 1')
  pop.close()
  assert.equal((await restarted.request('inbox')).total, 1)
  const changes = await restarted.events()
  assert.equal((await restarted.request('inbox/' + id, 200, 'DELETE')).deleted, true)
  assert.equal((await changes.next('message.deleted')).data.id, id)
  await restarted.request('inbox/' + id, 404)
  const second = await deliver('Second')
  assert.equal((await changes.next('message.received')).data.id, second)
  const confirmed = await login(t, restarted.pop, token)
  await confirmed.command('DELE 1')
  await confirmed.command('QUIT')
  assert.equal((await changes.next('message.deleted')).data.id, second)
  changes.close()
  assert.equal(run(alice, 'inbox'), '')
  assert.equal((await restarted.request('inbox')).total, 0)
  await restarted.stop()
})
