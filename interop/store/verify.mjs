import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { chmodSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import crypto from 'hypercore-crypto'

assert(process.argv[2], 'usage: node verify.mjs PATH_TO_STORE_ADAPTER')
const adapter = resolve(process.argv[2])
const scratch = mkdtempSync(join(realpathSync(tmpdir()), 'quince-store-'))
const root = join(scratch, 'account')
const other = join(scratch, 'other')
const mode = path => statSync(path).mode & 0o777
const mime = (id, body = 'Hello, Quince!') => `Message-ID: <${id}@quincemail.com>\r\nSubject: Test\r\n\r\n${body}\r\n`
let checks = 0

// Each invocation starts a new process. No operation can rely on RAM from
// the previous one, including delivery retries and duplicate suppression.
function run (op, args = [], input = '', status = 0, dir = root) {
  const result = spawnSync(adapter, [op, dir, ...args.map(String)], {
    input, encoding: 'utf8', timeout: 10000, maxBuffer: 12 * 1024 * 1024
  })
  if (result.error) throw result.error
  assert.equal(result.status, status, `${op} returned ${result.status} ${result.stderr}`)
  if (status !== 0) assert.equal(result.stdout, '')
  checks++
  return result.stdout
}

async function concurrent (op, args, input, dir) {
  const proc = spawn(adapter, [op, dir, ...args], { timeout: 10000, stdio: [input ? 'pipe' : 'ignore', 'pipe', 'inherit'] })
  const exit = once(proc, 'close')
  let output = ''
  proc.stdout.on('data', data => { output += data.toString() })
  if (input) proc.stdin.end(input)
  assert.deepEqual(await exit, [0, null])
  checks++
  return output
}

function checkModes (dir) {
  assert.equal(mode(dir), 0o700)
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    assert(!entry.name.startsWith('.tmp-'))
    if (entry.isDirectory()) checkModes(path)
    else assert.equal(mode(path), 0o600)
  }
}

try {
  const keys = await Promise.all(Array.from({ length: 6 }, () => concurrent('identity', [], '', root)))
  assert.equal(new Set(keys).size, 1)
  const key = run('identity')
  assert.match(key, /^[a-f0-9]{64}$/)
  assert.equal(key, keys[0])
  assert.equal(readFileSync(join(root, 'id_pub'), 'utf8'), key)
  const secret = Buffer.from(readFileSync(join(root, 'id'), 'utf8'), 'hex')
  assert.equal(secret.length, 64)
  const reference = crypto.keyPair(secret.subarray(0, 32))
  assert(reference.secretKey.equals(secret))
  assert.equal(reference.publicKey.toString('hex'), key)
  secret.fill(0)
  reference.secretKey.fill(0)

  const agent = run('token')
  assert.equal(run('token'), agent)
  assert.match(readFileSync(join(root, 'agent_token'), 'utf8'), /^[a-f0-9]{64}$/)
  const otherKey = run('identity', [], '', 0, other)
  assert.notEqual(key, otherKey)
  assert.notEqual(run('token', [], '', 0, other), agent)
  assert.deepEqual(JSON.parse(run('contacts')), [])
  run('allowed', [otherKey], '', 1)
  run('allow', [otherKey.toUpperCase()])
  run('allow', [otherKey])
  run('allowed', [otherKey])
  run('allowed', [otherKey], '', 1, other)
  assert.deepEqual(JSON.parse(run('contacts')), [otherKey])
  run('allow', ['../id'], '', 1)
  run('disallow', [otherKey])
  run('allowed', [otherKey], '', 1)

  const id = run('id')
  assert.match(id, /^[a-f0-9]{32}$/)
  assert.notEqual(id, run('id'))
  const body = mime(id, 'Unicode ✉\r\n.second line')
  run('incoming', [otherKey], body, 1)
  run('enqueue', [otherKey, 1000], body, 1)
  run('allow', [otherKey])
  const delivery = await Promise.all(Array.from({ length: 6 }, () => concurrent('incoming', [otherKey], body, root)))
  assert.equal(delivery.filter(x => x === 'new').length, 1)
  assert.equal(delivery.filter(x => x === 'duplicate').length, 5)
  assert.equal(run('incoming', [otherKey], body), 'duplicate')
  run('incoming', [otherKey], mime(id, 'different'), 1)
  run('incoming', [key], body, 1)
  run('incoming', [otherKey], mime('../id'), 1)
  run('incoming', [otherKey], 'no message id', 1)
  run('incoming', [otherKey], mime('too-large', 'x'.repeat(10 * 1024 * 1024)), 1)
  assert.deepEqual(JSON.parse(run('inbox')), [id])
  assert.equal(run('read', [id]), body)
  // Recreate a stop between linkat and unlinkat. Recovery must require the
  // same private inode and an internal nonce, never just a matching prefix.
  const inboxFile = join(root, 'inbox', id + '.msg')
  const pendingLink = join(root, 'inbox', '.tmp-' + 'b'.repeat(32))
  const unrelated = join(root, 'inbox', '.tmp-unrelated')
  linkSync(inboxFile, unrelated)
  run('inbox', [], '', 1)
  assert.equal(statSync(inboxFile).nlink, 2)
  unlinkSync(unrelated)
  linkSync(inboxFile, pendingLink)
  assert.deepEqual(JSON.parse(run('inbox')), [id])
  assert.equal(statSync(inboxFile).nlink, 1)
  assert.equal(run('read', [id]), body)
  assert.deepEqual(JSON.parse(run('inbox', [], '', 0, other)), [])
  run('read', [id], '', 1, other)
  for (const invalid of ['..', '../id', '/', 'inbox/../id', 'a'.repeat(129)]) {
    run('read', [invalid], '', 1)
    run('remove', [invalid], '', 1)
  }
  run('remove', [id])
  run('read', [id], '', 1)
  assert.deepEqual(JSON.parse(run('inbox')), [])

  const all = '18446744073709551615'
  const due = now => JSON.parse(run('due', [now]))
  run('enqueue', [otherKey, 1000], body)
  const queueFile = join(root, 'queue', id + '.msg')
  linkSync(queueFile, join(root, 'queue', '.tmp-' + 'a'.repeat(32)))
  assert.equal(due(1000)[0].mime, body)
  assert.equal(statSync(queueFile).nlink, 1)
  run('enqueue', [key, 1000], mime(id, 'collision'), 1)
  assert.deepEqual(due(999), [])
  assert.deepEqual(due(1000), [{ id, to: otherKey, mime: body, attempts: 0, next_ms: 1000 }])
  let at = 1000
  for (let i = 0; i < 11; i++) {
    run('retry', [id, at])
    at += Math.min(300000, 1000 * 2 ** i)
    assert.deepEqual(due(at - 1), [])
    assert.deepEqual(due(all), [{ id, to: otherKey, mime: body, attempts: i + 1, next_ms: at }])
  }
  run('sent', [id])
  assert.deepEqual(due(all), [])
  assert.equal(readFileSync(join(root, 'sent', id + '.msg')).subarray(80).toString(), body)
  run('enqueue', [otherKey, at], body, 1)
  run('retry', [id, at], '', 1)
  assert.deepEqual(JSON.parse(run('inbox')), [])
  checkModes(root)
  checkModes(other)

  // Invalid, inconsistent, incomplete and unsafe identities must be left intact.
  const keyFile = join(other, 'id')
  const pubFile = join(other, 'id_pub')
  const original = readFileSync(keyFile)
  const refuse = () => run('identity', [], '', 1, other)
  chmodSync(keyFile, 0o644)
  refuse()
  chmodSync(keyFile, 0o600)
  writeFileSync(keyFile, 'broken')
  refuse()
  assert.equal(readFileSync(keyFile, 'utf8'), 'broken')
  // Keep the 64-byte sodium format and matching public halves, but change
  // a seed nibble. A format-only check would accept this inconsistent pair.
  const changed = Buffer.from(original)
  changed[0] = changed[0] === 48 ? 49 : 48
  writeFileSync(keyFile, changed)
  refuse()
  assert(readFileSync(keyFile).equals(changed))
  changed.fill(0)
  writeFileSync(keyFile, original)
  writeFileSync(pubFile, key)
  refuse()
  writeFileSync(pubFile, otherKey)
  linkSync(keyFile, join(scratch, 'linked'))
  refuse()
  unlinkSync(join(scratch, 'linked'))
  unlinkSync(pubFile)
  refuse()
  symlinkSync(join(root, 'id_pub'), pubFile)
  refuse()
  assert(readFileSync(keyFile).equals(original))
  original.fill(0)
  const tokenPath = join(other, 'agent_token')
  chmodSync(tokenPath, 0o644)
  run('token', [], '', 1, other)
  const unsafe = join(scratch, 'unsafe')
  mkdirSync(unsafe)
  chmodSync(unsafe, 0o755)
  run('identity', [], '', 1, unsafe)
  const link = join(scratch, 'alias')
  symlinkSync(root, link)
  run('identity', [], '', 1, link)
  run('identity', [], '', 1, join(link, 'nested'))

  // Force real persistence errors under the disposable account.
  const blocked = join(scratch, 'blocked')
  mkdirSync(blocked, { mode: 0o700 })
  writeFileSync(join(blocked, 'inbox'), 'file')
  symlinkSync(join(root, 'queue'), join(blocked, 'queue'))
  run('incoming', [key], body, 1, blocked)
  run('enqueue', [key, 0], body, 1, blocked)
  assert.deepEqual(due(all), [])
  assert.equal(run('identity'), key)
  console.log(`Quince storage passed ${checks} process, persistence and isolation checks`)
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
