import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import test from 'node:test'

const adapter = process.argv[2]
assert(adapter, 'Usage: node interop/delivery/verify.mjs PATH_TO_DELIVERY_PROBE')
const rejected = 4
const timedOut = 5

function sandbox(t) {
  const root = mkdtempSync(join(tmpdir(), 'quince-delivery-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return root
}

function run(args, input, expected) {
  const result = spawnSync(adapter, args, { input, encoding: 'utf8', timeout: 20000, maxBuffer: 11 * 1024 * 1024 })
  assert.ifError(result.error)
  assert.equal(result.status, expected, args[0] + ' ' + args[1] + ' ' + result.stderr)
  return result.stdout
}

// Launch two independent native processes. The receiver announces only the
// ephemeral port. The sender reads its test message on stdin, then enqueues,
// connects, and transitions to sent only after the remote storage ACK.
async function exchange(root, mode, body, expected) {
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
    run(['client', mode, sender, String(port)], body, expected)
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
  const body = '.start\r\n' + 'x'.repeat(1024 * 1024) + '\r\n..tail\r\n'
  const first = await exchange(root, 'normal', body, 0)
  assert.equal(first.slice(first.indexOf('\r\n\r\n') + 4), body)
  assert.equal(await exchange(root, 'normal', body, 0), first)
  assert.equal(await exchange(root, 'normal', 'conflicting content', rejected), first)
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
