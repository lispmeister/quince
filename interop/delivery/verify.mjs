import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { existsSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import test from 'node:test'

const adapter = process.argv[2]
assert(adapter, 'Usage: node interop/delivery/verify.mjs PATH_TO_DELIVERY_PROBE')
const rejected = 4
const timedOut = 5

function sandbox(t) {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'quince-delivery-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return root
}

function run(args, input, expected) {
  const result = spawnSync(adapter, args, { input, encoding: 'utf8', timeout: 20000, maxBuffer: 11 * 1024 * 1024 })
  assert.ifError(result.error)
  assert.equal(result.status, expected, args[0] + ' ' + args[1] + ' ' + result.stderr)
  return result.stdout
}

// Drop only the ACK for the client's FIN, after both SMTP replies. The
// receiver should answer the repeated FIN without reprocessing DATA.
async function loseFinalAck(port, sender, body) {
  const host = '127.0.0.1'
  const proxy = createSocket('udp4')
  let clientPort, endAck
  let ends = 0, acks = 0
  proxy.on('message', (wire, from) => {
    const server = from.port === port
    if (!server) clientPort = from.port
    if (wire.length >= 20 && wire[0] === 0xff && wire[1] === 1) {
      if (!server && (wire[2] & 2)) {
        endAck = (wire.readUInt32LE(12) + 1) >>> 0
        ends++
      }
      if (server && wire[2] === 0 && wire.readUInt32LE(16) === endAck && ++acks === 1) return
    }
    proxy.send(wire, server ? clientPort : port, host)
  })
  proxy.bind(0, host)
  await once(proxy, 'listening')
  try {
    const client = spawn(adapter, ['client', 'normal', sender, String(proxy.address().port)], { timeout: 20000 })
    client.stderr.pipe(process.stderr)
    client.stdin.end(body)
    const [code, signal] = await once(client, 'close')
    assert.equal(code, 0, signal)
    assert(ends > 1, 'client did not repeat its FIN')
    assert(acks > 1, 'receiver did not acknowledge the repeated FIN')
  } finally { proxy.close() }
}

// Launch two independent native processes. The receiver announces only the
// ephemeral port. The sender reads its test message on stdin, then enqueues,
// connects, and transitions to sent only after the remote storage ACK.
async function exchange(root, mode, body, expected, dropAck = false) {
  const receiver = join(root, 'receiver')
  const sender = mkdtempSync(join(root, 'sender-'))
  const child = spawn(adapter, ['server', mode, receiver], { timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'] })
  const closed = once(child, 'close')
  let errors = ''
  child.stderr.on('data', chunk => { errors += chunk })
  try {
    let port
    for await (const line of createInterface({ input: child.stdout })) {
      port = Number(line)
      break
    }
    assert(Number.isInteger(port) && port > 0 && port <= 65535, errors || 'no server port')
    if (dropAck) await loseFinalAck(port, sender, body)
    else run(['client', mode, sender, String(port)], body, expected)
    const [code, signal] = await closed
    assert.equal(code, expected, mode + ' server ' + (signal || errors))
    assert.equal(existsSync(join(sender, 'queue', 'delivery-test.msg')), expected !== 0)
    assert.equal(existsSync(join(sender, 'sent', 'delivery-test.msg')), expected === 0)
    return run(['inbox', mode, receiver], '', 0)
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
    await closed
  }
}

test('encrypted DATA larger than the UDX queue, exact retry and conflicting ID', async t => {
  const root = sandbox(t)
  const body = '.start\r\n' + ('x'.repeat(900) + '\r\n').repeat(1163) + '..tail\r\n'
  const first = await exchange(root, 'normal', body, 0)
  assert.equal(first.slice(first.indexOf('\r\n\r\n') + 4), body)
  assert.equal(await exchange(root, 'normal', body, 0), first)
  assert.equal(await exchange(root, 'normal', 'conflicting content', rejected), first)
})

test('a lost final UDX ACK leaves one stored message and an empty queue', async t => {
  const mime = await exchange(sandbox(t), 'normal', 'Stored once', 0, true)
  assert(mime.endsWith('\r\n\r\nStored once\r\n'))
})

for (const [mode, description] of [
  ['deny', 'authenticated peer outside receiver whitelist'],
  ['invalid', 'locally modified MIME after enqueue'],
  ['corrupt', 'remote body signature mismatch'],
  ['partial', 'premature FIN during DATA'],
  ['timeout', 'expired sender deadline and idle receiver deadline']
]) {
  test(description + ' leaves inbox empty and delivery queued', async t => {
    const expected = mode === 'timeout' ? timedOut : rejected
    assert.equal(await exchange(sandbox(t), mode, 'test', expected), '')
  })
}
