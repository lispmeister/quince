import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import test from 'node:test'
import HyperDHT from 'hyperdht'
import crypto from 'hypercore-crypto'

const require = createRequire(import.meta.url)
assert.equal(require('hyperdht/package.json').version, '6.29.0')
const cli = process.argv[2]
assert(cli, 'Usage: node discover.mjs PATH_TO_QUINCE')
const host = '127.0.0.1'
const env = { PATH: '' }

function local(...args) {
  const proc = spawnSync(cli, args, { timeout: 5000, encoding: 'utf8', env })
  if (proc.error) throw proc.error
  assert.equal(proc.status, 0, proc.stderr)
  return args[1] === 'read' ? proc.stdout : proc.stdout.trim()
}

async function bootstrapper() {
  const temp = createSocket('udp4')
  temp.bind(0, host)
  await once(temp, 'listening')
  const { port } = temp.address()
  temp.close()
  await once(temp, 'close')
  return HyperDHT.bootstrapper(port, host, { host, bootstrap: [], nodes: [] })
}

for (const allowed of [true, false]) {
  const outcome = allowed ? 'delivers signed mail' : 'rejects an unlisted sender'
  test('native rendezvous ' + outcome, { timeout: 25000 }, async t => {
    const dir = await mkdtemp(join(await realpath(tmpdir()), 'quince-rendezvous-'))
    const seed = await bootstrapper()
    t.after(async () => {
      await seed.destroy()
      await rm(dir, { recursive: true, force: true })
    })
    await seed.fullyBootstrapped()
    assert(seed.id)
    assert.equal(seed.address().host, host)
    assert.equal(seed.bootstrapNodes.length, 0)
    const port = String(seed.port)
    const sender = join(dir, 'sender')
    const receiver = join(dir, 'receiver')
    const senderKey = local(sender, 'init')
    const receiverKey = local(receiver, 'init')
    local(sender, 'allow', receiverKey)
    if (allowed) local(receiver, 'allow', senderKey)

    const listener = spawn(cli, [receiver, 'announced', host, '0', host, port], {
      env, timeout: 15000, stdio: ['ignore', 'pipe', 'pipe']
    })
    const exit = once(listener, 'close')
    t.after(async () => {
      if (listener.exitCode === null) listener.kill()
      await exit
    })
    const lines = createInterface({ input: listener.stdout })
    const [bound] = await Promise.race([
      once(lines, 'line', { signal: t.signal }),
      exit.then(([code]) => { throw Error('registration failed, exit ' + code) })
    ])
    const target = HyperDHT.hash(Buffer.from(receiverKey, 'hex'))
    // A real persistent JS node only installs this route after verifying the signature.
    const registration = seed._router.get(target)
    assert(registration)
    assert.equal(registration.relay.host, host)
    assert.equal(registration.relay.port, Number(bound))
    assert.notEqual(Number(bound), seed.port)
    assert.equal(registration.record.subarray(0, 32).toString('hex'), receiverKey)

    const body = 'Rendezvous delivery\n.\nCafé'
    // No receiver address or port is supplied to the sender.
    const proc = spawn(cli, [sender, 'send', receiverKey, host, port, 'Discovered', body], {
      env: { ...env, QUINCE_DISCOVER_FROM: host }, timeout: 15000
    })
    const output = []
    proc.stdout.on('data', data => output.push(data))
    proc.stderr.pipe(process.stderr)
    const [code, signal] = await once(proc, 'close')
    assert.equal(signal, null)
    assert.equal(code, allowed ? 0 : 75)
    assert.deepEqual(await exit, [allowed ? 0 : 1, null])
    const [action, id] = Buffer.concat(output).toString().trim().split(' ')
    assert.equal(action, allowed ? 'sent' : 'queued')
    assert.match(id, /^[0-9a-f]{32}$/)
    assert.equal(local(receiver, 'inbox'), allowed ? id : '')
    assert.equal(local(sender, 'queue'), allowed ? '' : id)
    if (!allowed) return
    const raw = local(receiver, 'read', id)
    assert(raw.includes('From: user@' + senderKey + '.quincemail.com'))
    assert(raw.includes('To: user@' + receiverKey + '.quincemail.com'))
    const signature = raw.match(/^X-Quince-Signature: ([a-f0-9]{128})\r?$/m)
    assert(signature)
    const text = raw.slice(raw.indexOf('\r\n\r\n') + 4)
    assert.equal(text, body.replaceAll('\n', '\r\n') + '\r\n')
    assert(crypto.verify(crypto.hash(Buffer.from(text)), Buffer.from(signature[1], 'hex'), Buffer.from(senderKey, 'hex')))
  })
}
