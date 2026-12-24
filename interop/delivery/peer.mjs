import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import test from 'node:test'
import HyperDHT from 'hyperdht'
import { verifyMessage } from '../../src/crypto.ts'

assert(process.argv[2], 'Usage: node interop/delivery/peer.mjs PATH_TO_QUINCE')
const cli = resolve(process.argv[2])
const host = '127.0.0.1'
const env = { PATH: '' }

function local(root, ...args) {
  const result = spawnSync(cli, [root, ...args], { env, encoding: 'utf8', timeout: 5000 })
  assert.ifError(result.error)
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trim()
}

async function smtp(socket, mode, sender, recipient, root) {
  assert.equal(socket.remotePublicKey.toString('hex'), sender)
  const lines = createInterface({ input: socket, crlfDelay: Infinity })[Symbol.asyncIterator]()
  async function expect(command, reply) {
    assert.equal((await lines.next()).value, command)
    if (reply) socket.write(reply + '\r\n')
  }
  socket.write('220 test.local ESMTP\r\n')
  await expect('EHLO quince.local', '250 test.local')
  await expect('MAIL FROM:<user@' + sender + '.quincemail.com>', '250 OK')
  await expect('RCPT TO:<user@' + recipient + '.quincemail.com>', '250 OK')
  await expect('DATA')
  if (mode === 'revoke') local(root, 'disallow', recipient)
  socket.write('354 Send message\r\n')
  if (mode === 'revoke') {
    assert.equal((await lines.next()).done, true, 'unexpected message after revocation')
    socket.end()
    return
  }

  // Trigger the stock SecretStream keepalive deterministically while the
  // attachment still exceeds the native 256 KiB send queue.
  const data = []
  while (true) {
    const { done, value: line } = await lines.next()
    if (done) {
      assert.equal(mode, 'early', 'DATA ended before the terminator')
      assert(data.length > 0)
      socket.end()
      return
    }
    if (line === '.') break
    if (!data.length) {
      if (mode === 'keepalive') socket.sendKeepAlive()
      if (mode === 'early') socket.write('250 Too early\r\n')
    }
    data.push(line.startsWith('..') ? line.slice(1) : line)
  }
  assert.notEqual(mode, 'early', 'sender continued after a premature DATA reply')
  const mime = data.join('\r\n')
  assert(verifyMessage(mime, sender).valid, 'peer received incomplete or invalid signed MIME')
  if (mode === 'no-250') {
    socket.end()
  } else {
    if (mode === 'revoke-final') local(root, 'disallow', recipient)
    socket.write('250 Message stored\r\n')
    await expect('QUIT')
    if (mode === 'no-221') socket.end()
    else socket.end('221 Closing connection\r\n')
  }
  return mime
}

for (const [mode, description] of [
  ['revoke', 'outbound revocation before 354 stops unsent DATA'],
  ['revoke-final', 'outbound revocation after sending DATA preserves the final 250'],
  ['normal', 'JS peer accepts DATA and closes normally'],
  ['no-221', 'missing QUIT reply preserves a positive DATA receipt'],
  ['no-250', 'EOF without a DATA receipt keeps the message queued'],
  ['keepalive', 'empty encrypted keepalive during backpressure permits complete DATA'],
  ['early', 'a premature nonempty DATA receipt leaves the message queued']
]) {
  test(description, { timeout: 20000 }, async t => {
    const dir = await mkdtemp(join(await realpath(tmpdir()), 'quince-smtp-peer-'))
    t.after(() => rm(dir, { recursive: true, force: true }))
    const root = join(dir, 'sender')
    const sender = local(root, 'init')
    const dht = new HyperDHT({ host, port: [0, 0], bootstrap: [], nodes: [], firewalled: true, ephemeral: true })
    let socket, session
    t.after(async () => {
      socket?.destroy()
      await dht.destroy()
    })
    await dht.fullyBootstrapped()
    assert.equal(dht.bootstrapNodes.length, 0)
    assert.equal(dht.address().host, host)
    const server = dht.createServer({
      holepunch: false, shareLocalAddress: false,
      firewall: (key, _, from) => from.host !== host || key.toString('hex') !== sender
    }, peer => {
      socket = peer
      session = smtp(peer, mode, sender, recipient, root)
      session.catch(() => peer.destroy())
    })
    await server.listen()
    const recipient = server.publicKey.toString('hex')
    local(root, 'allow', recipient)

    const args = [root, 'send', recipient, host, String(dht.address().port), 'Storage ACK', 'Hello\n.\nWorld']
    const large = mode === 'keepalive' || mode === 'early'
    const bytes = large && randomBytes(1024 * 1024)
    if (large) {
      const file = join(dir, 'attachment.bin')
      await writeFile(file, bytes)
      args.push(file)
    }
    const child = spawn(cli, args, { env, signal: t.signal, timeout: 15000 })
    let output = ''
    child.stdout.on('data', chunk => { output += chunk })
    child.stderr.pipe(process.stderr)
    const [code, signal] = await once(child, 'close')
    assert.equal(signal, null, 'sender exceeded deadline')
    assert(session, 'sender never connected')
    const mime = await session
    const accepted = mode !== 'revoke' && mode !== 'no-250' && mode !== 'early'
    assert.equal(code, accepted ? 0 : 75)
    const id = output.trim().split(' ')[1]
    assert.match(id, /^[0-9a-f]{32}$/)
    assert.equal(output, (accepted ? 'sent ' : 'queued ') + id + '\n')
    assert.equal(local(root, 'queue'), accepted ? '' : id)
    assert.deepEqual(await readdir(join(root, 'sent')), accepted ? [id + '.msg'] : [])
    if (mime) assert(mime.includes('Message-ID: <' + id + '@quincemail.com>'))
    if (mode === 'keepalive') {
      const encoded = mime.split('Content-Transfer-Encoding: base64\r\n\r\n')[1].split('\r\n--')[0]
      assert.deepEqual(Buffer.from(encoded, 'base64'), bytes)
    }
  })
}
