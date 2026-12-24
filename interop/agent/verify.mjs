import { reviewThread } from './search.mjs'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { chmod, mkdir, mkdtemp, readFile, realpath, rename, rm, stat, symlink, truncate, writeFile } from 'node:fs/promises'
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
  async function request(path, status = 200, method = 'GET', body, timeout = 5000) {
    const response = await fetch(url + path, {
      method, headers: { ...headers, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body), signal: AbortSignal.timeout(timeout)
    })
    const text = await response.text()
    assert.equal(response.status, status, path + ' ' + text.slice(0, 128))
    if (path.endsWith('/raw')) {
      assert.equal(response.headers.get('content-type'), 'message/rfc822')
      return text
    }
    return JSON.parse(text)
  }
  async function events(last, types = 'message.queued,message.received,message.deleted') {
    const req = get(url + 'events?' + new URLSearchParams({ types }), {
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
  const legacy = await service.request('inbox/legacy')
  assert.equal(legacy.signatureValid, null)
  assert.equal(legacy.receivedAt, null)
  assert.equal(legacy.senderPubkey, key)
  assert.equal(legacy.text, '.hello')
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
    'X-Quince-Message-Type: review-response', 'In-Reply-To: <parent@quincemail.com>',
    'References: <topic@quincemail.com>', ' <parent@quincemail.com>',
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
  assert.match(stored.subarray(0, 34).toString(), /^Q2[0-9a-f]{32}$/)
  assert(stored.readBigUInt64LE(34) > 0n)
  assert.equal(stored[42], 1)
  assert.equal(stored.subarray(43, 107).toString(), aliceKey)
  assert.deepEqual(stored.subarray(107), Buffer.from(mime))
  const mailbox = await serve(t, bob, run(bob, 'token'))
  assert.equal((await mailbox.request('inbox')).messages[0].subject, 'Re: Café')
  const detail = await mailbox.request('inbox/' + id)
  assert.equal(detail.subject, 'Re: Café')
  assert.equal(detail.messageType, 'review-response')
  assert.equal(detail.inReplyTo, '<parent@quincemail.com>')
  assert.deepEqual(detail.references, ['<topic@quincemail.com>', '<parent@quincemail.com>'])
  assert.equal(detail.contentType, 'text/plain; charset=utf-8')
  assert.equal(detail.text, 'αβ\r\n.\r\n..dots')
  assert.equal(detail.attachments[0].name, 'binary.bin')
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

test('native transfer selection, protected controls and progress events', { timeout: 30000 }, async t => {
  const tmp = await mkdtemp(join(await realpath(tmpdir()), 'quince-controls-'))
  const root = join(tmp, 'alice')
  const alice = run(root, 'init')
  const bob = run(join(tmp, 'bob'), 'init')
  const token = run(root, 'token')
  const client = await serve(t, root, token)
  t.after(() => rm(tmp, { recursive: true, force: true }))
  const file = 'report.bin'
  const uri = 'quince:/media/' + file
  const data = Buffer.alloc(65537, 247)
  await writeFile(join(root, 'media', file), data)
  await writeFile(join(root, 'media', 'empty.txt'), '')
  await symlink(file, join(root, 'media', 'link'))
  for (const path of ['api/transfers', 'api/stage', 'media/' + bob + '/' + file]) {
    const response = await fetch(new URL('/' + path, client.url), { signal: AbortSignal.timeout(3000) })
    assert.equal(response.status, 401)
    await response.text()
  }
  await client.request('send', 422, 'POST', { to: bob, files: [uri] })
  run(root, 'allow', bob)
  await client.request('send', 400, 'POST', { to: bob, body: 'test', file })
  for (const name of ['missing', '../id', 'link', 'quince:/media/../id', 'dir/name']) {
    await client.request('send', 422, 'POST', { to: bob, files: [name] })
    await client.request('send', 422, 'POST', { to: bob, inline: [name] })
  }
  await client.request('send', 422, 'POST', { to: bob, files: [uri, file] })
  await client.request('transfers?invalid=true', 400)
  assert.equal(run(root, 'queue'), '')
  const quoted = await client.request('send', 202, 'POST', { to: bob, body: '> ' + uri })
  const raw = async id => (await readFile(join(root, 'queue', id + '.msg'))).subarray(80).toString()
  assert(!(await raw(quoted.id)).includes('vnd.quince.files+json'))
  assert.deepEqual((await client.request('transfers')).transfers, [])
  const events = await client.events(null, 'message.queued,transfer.updated')
  const queued = await client.request('send', 202, 'POST', { to: bob, files: [uri] })
  const mime = await raw(queued.id)
  assert(verifyMessage(mime, alice).valid)
  assert(mime.includes(uri) && mime.includes('application/vnd.quince.files+json'))
  assert(mime.length < data.length)
  assert.equal((await events.next('message.queued')).data.id, queued.id)
  const { data: transfer } = await events.next('transfer.updated')
  assert.equal(transfer.verified, 0)
  assert.equal(transfer.total, data.length)
  assert.equal(transfer.message, queued.id)
  assert.equal(transfer.state, 'pending')
  assert.equal(transfer.recipient, bob)
  assert.equal(transfer.sender, alice)
  assert.equal(transfer.path, '')
  assert.equal(transfer.outgoing, true)
  assert(!('hashes' in transfer))
  assert.deepEqual(JSON.parse(run(root, 'transfers')), transfer)
  const route = 'transfers/' + transfer.id
  assert.deepEqual(await client.request(route), transfer)
  await client.request('../media/' + bob + '/' + file, 404)
  const denied = await fetch(client.url + route + '/cancel', { method: 'POST', signal: AbortSignal.timeout(3000) })
  assert.equal(denied.status, 401)
  await denied.text()
  run(root, 'disallow', bob)
  assert.equal((await client.request(route)).state, 'blocked')
  await client.request(route + '/resume', 422, 'POST')
  run(root, 'allow', bob)
  assert.equal((await client.request(route + '/resume', 200, 'POST')).state, 'pending')
  events.close()
  assert.equal((await client.request(route + '/cancel', 200, 'POST')).state, 'cancelled')
  await client.request(route + '/resume', 422, 'POST')
  assert.equal(run(root, 'transfers'), '')
  assert.equal(JSON.parse(run(root, 'transfers', '--all')).state, 'cancelled')
  assert.equal((await client.request('transfers?all=true')).transfers[0].state, 'cancelled')

  const inline = await client.request('send', 202, 'POST', { to: bob, inline: [uri] })
  assert((await raw(inline.id)).includes('filename="report.bin"'))
  const cliInline = run(root, 'enqueue', bob, 'inline', '', '--inline', file).split(' ')[1]
  assert((await raw(cliInline)).includes('filename="report.bin"'))
  const cliFiles = run(root, 'enqueue', bob, 'multiple', 'body', '--file', uri, '--file', 'empty.txt').split(' ')[1]
  assert((await raw(cliFiles)).includes('quince:/media/empty.txt'))
  const pair = run(root, 'transfers').split('\n').map(line => JSON.parse(line))
  assert.equal(pair.length, 2)
  assert(pair.every(item => item.message === cliFiles))
  assert.deepEqual(pair.map(item => item.total).sort((a, b) => a - b), [0, data.length])
  run(root, 'transfers', 'resume', pair[0].id)
  run(root, 'transfers', 'cancel', pair[0].id)
  assert.equal(JSON.parse(run(root, 'transfers')).id, pair[1].id)
  assert(run(root, 'queue', '--all').split('\n').some(line => JSON.parse(line).id === cliFiles))
  await chmod(join(root, 'queue'), 0o755)
  await client.request('send', 500, 'POST', { to: bob, files: [uri] })
  await chmod(join(root, 'queue'), 0o700)
  assert.equal(JSON.parse(run(root, 'transfers')).id, pair[1].id)
})

test('SMTP stage is immutable, recipient-bound and usable only once', { timeout: 30000 }, async t => {
  const tmp = await mkdtemp(join(await realpath(tmpdir()), 'quince-grant-'))
  const root = join(tmp, 'alice')
  const alice = run(root, 'init')
  const bob = run(join(tmp, 'bob'), 'init')
  const eve = run(join(tmp, 'eve'), 'init')
  const token = run(root, 'token')
  run(root, 'allow', bob)
  run(root, 'allow', eve)
  const input = JSON.stringify({ smtpPort: 0, pop3Port: 0, httpPort: 0, peers: { bob } })
  const setup = spawnSync(cli, [root, 'configure', '-'], { input, env, timeout: 5000 })
  assert.equal(setup.status, 0, String(setup.stderr))
  const file = join(root, 'media', 'report.txt')
  await writeFile(file, 'frozen data')
  const id = run(root, 'stage', 'bob', 'report.txt')
  await writeFile(file, 'different length')
  const service = await start(t, root, 'run')
  t.after(() => rm(tmp, { recursive: true, force: true }))
  const { smtp_port: smtp, http_port: http } = JSON.parse(service.line)
  const login = await smtpClient(t, smtp)
  await login.command('AUTH PLAIN ' + b64('\0user\0' + token), 235)
  const submit = async (target, grant, text, code) => {
    await login.command('MAIL FROM:<>')
    await login.command('RCPT TO:<user@' + target + '.quincemail.com>')
    await login.command('DATA', 354)
    const header = grant ? 'X-Quince-Stage: ' + grant + '\r\n' : ''
    return login.command(header + 'Subject: Grant\r\n\r\n' + text + '\r\n.', code)
  }
  const link = 'quince:/media/report.txt'
  await submit(eve, id, link, 550)
  await submit(bob, id, '> ' + link, 550)
  await submit(bob, id, 'quince:/media/not-selected.txt', 550)
  assert.equal(run(root, 'queue'), '')
  const ordinary = (await submit(bob, null, link, 250)).split(' ').at(-1)
  const raw = async message => (await readFile(join(root, 'queue', message + '.msg'))).subarray(80).toString()
  assert(!(await raw(ordinary)).includes('vnd.quince.files+json'))
  await chmod(join(root, 'queue'), 0o755)
  await submit('bob', id, link, 451)
  await chmod(join(root, 'queue'), 0o700)
  assert.equal(await submit('bob', id, link, 250), '250 Queued as ' + id)
  const mime = await raw(id)
  assert(!mime.includes('X-Quince-Stage'))
  assert(mime.includes(link + ' (11 bytes)'))
  assert(verifyMessage(mime, alice).valid)
  await submit(bob, id, link, 550)

  const staged = await fetch('http://' + host + ':' + http + '/api/stage', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ to: 'bob', files: [link] }), signal: AbortSignal.timeout(5000)
  })
  assert.equal(staged.status, 200)
  const next = await staged.json()
  assert.equal(next.recipient, bob)
  assert.equal(await submit(bob, next.id, link, 250), '250 Queued as ' + next.id)
  assert((await raw(next.id)).includes(link + ' (16 bytes)'))
  const expired = run(root, 'stage', bob, 'report.txt')
  const grantPath = join(root, 'staged', expired)
  const grant = JSON.parse(await readFile(grantPath, 'utf8'))
  await writeFile(grantPath, JSON.stringify({ ...grant, expires: 0 }))
  await submit(bob, expired, link, 550)
  await login.command('QUIT', 221)
})

test('typed PR review thread, filters, attachments and index recovery', { timeout: 30000 },
  t => reviewThread(t, { run, serve, start, host }))

test('HTTP stage and send leave POP3 and ordinary mail responsive during the snapshot', { timeout: 30000 }, async t => {
  const tmp = await mkdtemp(join(await realpath(tmpdir()), 'quince-stage-'))
  const root = join(tmp, 'alice')
  const token = run(root, 'token')
  const to = run(join(tmp, 'bob'), 'init')
  run(root, 'allow', to)
  const service = await serve(t, root, token)
  t.after(() => rm(tmp, { recursive: true, force: true }))
  const pop = await login(t, service.pop, token)
  const name = 'large.bin'
  const source = join(root, 'media', name)
  const snapshot = join(root, 'transfers', 'snapshot')
  await writeFile(source, '')
  await truncate(source, 128 * 1024 * 1024)
  async function duringSnapshot(selection, action) {
    // Observe real I/O so the assertion doesn't assume a particular disk speed.
    while (!t.signal.aborted) {
      try {
        if ((await stat(snapshot)).size > 0) break
      } catch (error) {
        if (error.code !== 'ENOENT') throw error
      }
      await new Promise(resolve => setTimeout(resolve, 2))
    }
    const [statLine, mail] = await Promise.all([
      pop.command('STAT'),
      service.request('send', 202, 'POST', { to, body: 'During ' + action })
    ])
    assert.equal(statLine, '+OK 0 0')
    assert((await stat(snapshot)).size > 0, 'requests should finish before the snapshot')
    const busy = await service.request('stage', 409, 'POST', selection)
    assert.equal(busy.error, 'file selection busy')
    return mail
  }

  const queued = []
  for (const [action, status] of [['stage', 200], ['send', 202]]) {
    const selection = { to, files: [name] }
    const result = service.request(action, status, 'POST', selection, 12000)
    const mail = await Promise.race([
      duringSnapshot(selection, action),
      result.then(() => assert.fail('snapshot completed before concurrent requests'))
    ])
    queued.push(mail.id)
    const completed = await result
    if (action === 'send') queued.push(completed.id)
    else assert.equal(completed.recipient, to)
  }
  assert.deepEqual(run(root, 'queue').split('\n').sort(), queued.sort())
  assert.equal((await service.request('transfers')).transfers.length, 2)
})
