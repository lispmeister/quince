import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { chmod, mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { get } from 'node:http'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import crypto from 'hypercore-crypto'
import { signMessage, verifyMessage } from '../../src/crypto.ts'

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
  async function multi(text, expect) {
    await command(text, expect)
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

async function retrieve(pop, raw) {
  const size = Buffer.byteLength(raw)
  assert.equal(await pop.command('STAT'), '+OK 1 ' + size)
  assert.equal(await pop.command('LIST 1'), '+OK 1 ' + size)
  assert.deepEqual(await pop.multi('LIST'), ['1 ' + size])
  const lines = await pop.multi('RETR 1', new RegExp('^\\+OK ' + size + ' octets$'))
  const wire = lines.map(line => line + '\r\n').join('')
  assert.equal(wire, raw)
  return wire
}

test('loopback agent shares durable signed mail with the peer CLI', { timeout: 30000 }, async t => {
  const tmp = await mkdtemp(join(await realpath(tmpdir()), 'quince-agent-'))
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
  assert(mime.endsWith(mail.body + '\r\n'))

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
  assert.deepEqual(await pop.multi('UIDL'), ['1 ' + id])
  assert(verifyMessage(await retrieve(pop, raw), bobKey).valid)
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

test('POP3 preserves legacy signed bytes in storage and counts its required final CRLF', async t => {
  const tmp = await mkdtemp(join(await realpath(tmpdir()), 'quince-old-pop-'))
  const root = join(tmp, 'account')
  const recipient = run(root, 'init')
  const token = run(root, 'token')
  const sender = crypto.keyPair(Buffer.alloc(32, 1))
  const key = sender.publicKey.toString('hex')
  const headers = 'From: user@' + key + '.quincemail.com\r\nTo: user@' + recipient + '.quincemail.com\r\n'
  const raw = signMessage(headers + 'Message-ID: <legacy@quincemail.com>\r\n\r\n.hello', sender.secretKey.toString('hex'))
  await mkdir(join(root, 'inbox'), { mode: 0o700, recursive: true })
  const path = join(root, 'inbox', 'legacy.msg')
  await writeFile(path, key + raw, { mode: 0o600 })
  const service = await serve(t, root, token)
  t.after(() => rm(tmp, { recursive: true, force: true }))
  const pop = await login(t, service.pop, token)
  await retrieve(pop, raw + '\r\n')
  await pop.command('QUIT')
  const stored = await service.request('inbox/legacy/raw')
  assert.equal(stored, raw)
  assert(verifyMessage(stored, key).valid)
  assert.equal(await readFile(path, 'utf8'), key + raw)
})

test('POP3 sessions cannot retrieve or delete a new delivery after HTTP deletion', { timeout: 30000 }, async t => {
  const tmp = await mkdtemp(join(await realpath(tmpdir()), 'quince-pop-replay-'))
  const alice = join(tmp, 'alice')
  const bob = join(tmp, 'bob')
  const aliceKey = run(alice, 'init')
  const bobKey = run(bob, 'init')
  run(alice, 'allow', bobKey)
  run(bob, 'allow', aliceKey)
  const token = run(bob, 'token')
  const service = await serve(t, bob, token)
  t.after(() => rm(tmp, { recursive: true, force: true }))
  const id = run(alice, 'enqueue', bobKey, 'Repeat', 'Identical signed mail').split(' ')[1]
  const flush = async () => {
    const peer = await start(t, bob, 'receive', host, '0')
    assert.equal(run(alice, 'flush', bobKey, host, peer.line), 'sent ' + id)
    assert.deepEqual(await peer.exit, [0, null])
  }
  await flush()
  const raw = await service.request('inbox/' + id + '/raw')
  const reader = await login(t, service.pop, token)
  const deleter = await login(t, service.pop, token)
  await deleter.command('DELE 1')
  await service.request('inbox/' + id, 200, 'DELETE')
  // Replay the original signed delivery, including the same ID and body.
  await rename(join(alice, 'sent', id + '.msg'), join(alice, 'queue', id + '.msg'))
  await flush()
  await reader.command('RETR 1', /^-ERR/)
  await deleter.command('QUIT', /^-ERR/)
  assert.equal(await service.request('inbox/' + id + '/raw'), raw)
  const fresh = await login(t, service.pop, token)
  assert(verifyMessage(await retrieve(fresh, raw), aliceKey).valid)
  await fresh.command('QUIT')
})

test('Python poplib retrieves long CLI text with and without an attachment', { timeout: 30000 }, async t => {
  const tmp = await mkdtemp(join(await realpath(tmpdir()), 'quince-pop-long-'))
  const alice = join(tmp, 'alice')
  const bob = join(tmp, 'bob')
  const aliceKey = run(alice, 'init')
  const bobKey = run(bob, 'init')
  run(alice, 'allow', bobKey)
  run(bob, 'allow', aliceKey)
  const token = run(bob, 'token')
  const service = await serve(t, bob, token)
  t.after(() => rm(tmp, { recursive: true, force: true }))
  const file = join(tmp, 'extra.txt')
  await writeFile(file, 'extra')
  const text = 'x'.repeat(5000)
  for (const files of [[], [file]]) {
    const peer = await start(t, bob, 'receive', host, '0')
    const id = run(alice, 'send', bobKey, host, peer.line, 'Long line', text, ...files).split(' ')[1]
    assert.deepEqual(await peer.exit, [0, null])
    const raw = await service.request('inbox/' + id + '/raw')
    const client = fileURLToPath(new URL('./retrieve.py', import.meta.url))
    const result = spawnSync('python3', ['-I', '-B', client], {
      input: JSON.stringify({ port: service.pop, token, text, attached: files.length > 0 }),
      encoding: 'utf8', timeout: 10000
    })
    assert.ifError(result.error)
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stdout, raw)
    assert(verifyMessage(result.stdout, aliceKey).valid)
    await service.request('inbox/' + id, 200, 'DELETE')
  }
})

async function smtpClient(t, port) {
  const socket = connect({ host, port })
  t.after(() => socket.destroy())
  socket.setTimeout(5000, () => socket.destroy())
  const lines = createInterface({ input: socket, crlfDelay: Infinity })[Symbol.asyncIterator]()
  async function response(code) {
    const reply = []
    do {
      const line = await lines.next()
      assert(!line.done, 'submission socket closed early')
      assert.equal(Number(line.value.slice(0, 3)), code, line.value)
      reply.push(line.value)
    } while (reply.at(-1)[3] === '-')
    return reply.join('\n')
  }
  async function command(text, code = 250) {
    socket.write(text + '\r\n')
    return response(code)
  }
  await response(220)
  await command('AUTH LOGIN', 503)
  const hello = await command('EHLO localhost')
  assert.match(hello, /SIZE 10485760/)
  assert.match(hello, /AUTH PLAIN LOGIN/)
  await command('MAIL FROM:<user@example.org>', 530)
  return { socket, command, response }
}

const b64 = value => Buffer.from(value).toString('base64')

test('configured SMTP AUTH, MIME submission, signed delivery and HTTP attachments', { timeout: 30000 }, async t => {
  const tmp = await mkdtemp(join(await realpath(tmpdir()), 'quince-submit-'))
  const alice = join(tmp, 'alice')
  const bob = join(tmp, 'bob')
  const aliceKey = run(alice, 'init')
  const bobKey = run(bob, 'init')
  const token = run(alice, 'token')
  const input = JSON.stringify({
    username: 'alice', smtpPort: 0, pop3Port: 0, httpPort: 0, peers: { bob: bobKey }
  })
  const setup = spawnSync(cli, [alice, 'configure', '-'], { input, env, timeout: 5000 })
  assert.equal(setup.status, 0, String(setup.stderr))
  const service = await start(t, alice, 'run')
  t.after(() => rm(tmp, { recursive: true, force: true }))
  const { http_port: http, smtp_port: smtp, pop_port: pop } = JSON.parse(service.line)
  assert(http > 0 && smtp > 0 && pop > 0 && new Set([http, smtp, pop]).size === 3)
  const api = async (path, status, body) => {
    const response = await fetch('http://' + host + ':' + http + '/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body), signal: AbortSignal.timeout(5000)
    })
    const payload = await response.text()
    assert.equal(response.status, status, payload.slice(0, 150))
    return JSON.parse(payload)
  }
  const sender = 'alice@' + aliceKey + '.quincemail.com'
  const recipient = 'user@' + bobKey + '.quincemail.com'
  assert.deepEqual(await api('identity', 200), { username: 'alice', publicKey: aliceKey, address: sender })
  const { socket, command, response } = await smtpClient(t, smtp)
  await command('AUTH PLAIN ' + b64('\0wrong\0' + token), 535)
  await command('AUTH PLAIN ' + b64('\0alice\0wrong'), 535)
  await command('AUTH PLAIN', 334)
  await command(b64('\0alice\0' + token), 235)
  await command('AUTH LOGIN', 503)
  await command('MAIL FROM:<alice@example.org> SIZE=10485761', 552)
  await command('MAIL FROM:<alice@example.org> SIZE=100 BODY=8BITMIME')
  await command('RCPT TO:<user@bob.quincemail.com>', 550)
  await command('RCPT TO:<bob@example.org>', 550)
  run(alice, 'allow', bobKey)
  run(bob, 'allow', aliceKey)
  await command('RCPT TO:<user@bob.quincemail.com>')
  await command('RCPT TO:<' + recipient + '>', 452)
  await command('RSET')
  await command('DATA', 503)
  await command('MAIL FROM:<>')
  await command('RCPT TO:<' + recipient + '>')
  await command('DATA', 354)
  await command('Subject: hello\r\nSubject: ambiguous\r\n\r\nno\r\n.', 550)
  assert.equal(run(alice, 'queue'), '')
  const binary = Buffer.alloc(65537)
  for (let i = 0; i < binary.length; i++) binary[i] = i
  const headers = [
    'From: forged@example.org', 'To: wrong@example.org', 'Cc: no@example.org', 'Bcc: hidden@example.org',
    'Reply-To: impersonator@example.org', 'Sender: forged@example.org', 'X-Quince-Signature: wrong',
    'Message-ID: <forged@quincemail.com>', 'Subject: Re:', ' Café', 'MIME-Version: 1.0',
    'Content-Type: multipart/mixed;', ' boundary="q"'
  ].join('\r\n')
  const body = [
    '--q', 'Content-Type: text/plain; charset=utf-8', '', 'αβ', '.', '..dots',
    '--q', 'Content-Type: application/octet-stream', 'Content-Transfer-Encoding: base64',
    'Content-Disposition: attachment; filename="binary.bin"', '',
    b64(binary).match(/.{1,76}/g).join('\r\n'), '--q--', ''
  ].join('\r\n')
  await command('MAIL FROM:<forged@example.org>')
  await command('RCPT TO:<mail@bob.quincemail.com>')
  await command('DATA', 354)
  const data = Buffer.from(headers + '\r\n\r\n' + body.replace(/^\./gm, '..') + '.\r\n')
  for (let i = 0; i < data.length; i += 83) socket.write(data.subarray(i, i + 83))
  const result = await response(250)
  const id = result.match(/^250 Queued as ([0-9a-f]{32})$/)[1]
  assert.equal(run(alice, 'queue'), id)
  await command('QUIT', 221)
  const queued = await readFile(join(alice, 'queue', id + '.msg'))
  const mime = queued.subarray(80).toString()
  assert(mime.startsWith('From: ' + sender + '\r\nTo: ' + recipient + '\r\nMessage-ID: <' + id + '@quincemail.com>\r\n'))
  assert(!mime.includes('example.org') && !mime.includes('forged'))
  assert(mime.includes('Content-Type: multipart/mixed;\r\n boundary="q"'))
  assert.equal(mime.slice(mime.indexOf('\r\n\r\n') + 4), body)
  const signature = mime.match(/^X-Quince-Signature: ([a-f0-9]{128})\r?$/m)[1]
  assert(crypto.verify(crypto.hash(Buffer.from(body)), Buffer.from(signature, 'hex'), Buffer.from(aliceKey, 'hex')))
  const receiver = await start(t, bob, 'receive', host, '0')
  assert.equal(run(alice, 'flush', bobKey, host, receiver.line), 'sent ' + id)
  assert.deepEqual(await receiver.exit, [0, null])
  assert.equal(run(bob, 'inbox'), id)
  const stored = await readFile(join(bob, 'inbox', id + '.msg'))
  assert.match(stored.subarray(0, 34).toString(), /^Q1[0-9a-f]{32}$/)
  assert.equal(stored.subarray(34, 98).toString(), aliceKey)
  assert.deepEqual(stored.subarray(98), Buffer.from(mime))
  const mailbox = await serve(t, bob, run(bob, 'token'))
  assert.equal((await mailbox.request('inbox')).messages[0].subject, 'Re: Café')
  assert.equal((await mailbox.request('inbox/' + id)).subject, 'Re: Café')
  assert.equal(await mailbox.request('inbox/' + id + '/raw'), mime)
  assert(mime.includes('Subject: Re:\r\n Café\r\n'))
  await mailbox.stop()
  const login = await smtpClient(t, smtp)
  await login.command('AUTH LOGIN', 334)
  await login.command(b64('alice'), 334)
  await login.command(b64(token), 235)
  await login.command('MAIL FROM:<>')
  await login.command('RCPT TO:<' + recipient + '>')
  await login.command('DATA', 354)
  run(alice, 'disallow', bobKey)
  await login.command('Subject: revoked\r\n\r\nbody\r\n.', 550)
  assert.equal(run(alice, 'queue'), '')
  run(alice, 'allow', bobKey)
  await chmod(join(alice, 'queue'), 0o755)
  await login.command('MAIL FROM:<>')
  await login.command('RCPT TO:<' + recipient + '>')
  await login.command('DATA', 354)
  await login.command('Subject: unsafe storage\r\n\r\nbody\r\n.', 451)
  await login.command('QUIT', 221)
  await chmod(join(alice, 'queue'), 0o700)
  assert.equal(run(alice, 'queue'), '')
  const file = { name: 'résumé 1.bin', base64: b64(binary) }
  for (const bad of [{ ...file, name: '../unsafe' }, { ...file, base64: '...' }]) {
    await api('send', 422, { to: 'bob', attachments: [bad] })
  }
  const attached = await api('send', 202, { to: 'bob', attachments: [file] })
  const sent = (await readFile(join(alice, 'queue', attached.id + '.msg'))).subarray(80).toString()
  assert(sent.startsWith('From: ' + sender + '\r\n'))
  assert(sent.includes("filename*=UTF-8''r%c3%a9sum%c3%a9%201.bin"))
  const encoded = sent.split('Content-Transfer-Encoding: base64\r\n\r\n')[1].split('\r\n--')[0]
  assert.deepEqual(Buffer.from(encoded, 'base64'), binary)
  await service.stop()
  assert.deepEqual(await service.exit, [0, null])
})
