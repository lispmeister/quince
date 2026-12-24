import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { closeSync, existsSync, linkSync, mkdtempSync, openSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, truncateSync, unlinkSync, writeFileSync, writeSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import crypto from 'hypercore-crypto'

assert(process.argv[2], 'usage: node transfers.mjs PATH_TO_STORE_ADAPTER')
const adapter = resolve(process.argv[2])
const scratch = mkdtempSync(join(realpathSync(tmpdir()), 'quince-file-store-'))
const a = join(scratch, 'alice')
const b = join(scratch, 'bob')
const c = join(scratch, 'carol')
const chunk = 256 * 1024
const mode = path => statSync(path).mode & 0o777
const hash = data => crypto.hash(data).toString('hex')
const nonce = () => randomBytes(16).toString('hex')
const part = (root, id) => join(root, 'transfers', id + '.part')
const original = join(a, 'media', 'report.pdf')
let checks = 0

// Each operation starts a new process. A small file-size limit forces a
// real short write followed by EFBIG without exhausting the host filesystem.
function run (args, input = '', status = 0, limited = false) {
  const cmd = limited
    ? ['bash', '-c', 'ulimit -f 8 || exit 3; trap "" XFSZ; exec "$@"', '--', adapter, ...args]
    : [adapter, ...args]
  const result = spawnSync(cmd[0], cmd.slice(1).map(String), { input, timeout: 15000, maxBuffer: 8 * 1024 * 1024 })
  if (result.error) throw result.error
  assert.equal(result.status, status, `${args[0]} ${args[2] || ''} returned ${result.status} ${result.signal || ''} ${result.stderr}`)
  checks++
  return result.stdout
}

function file (root, op, args = [], input = '', status = 0, limited = false) {
  return run(['files', root, op, ...args], input, status, limited)
}

try {
  const alice = run(['identity', a]).toString()
  const bob = run(['identity', b]).toString()
  const carol = run(['identity', c]).toString()
  const stage = (name = 'report.pdf', status = 0) => {
    const out = file(a, 'stage', [alice, bob, nonce(), name], '', status)
    if (!status) return JSON.parse(out)
  }
  const register = (offer, status = 0, root = b) => file(root, 'register', [], JSON.stringify([offer]), status)
  const item = (root, id) => JSON.parse(file(root, 'get', [id]))
  const missing = id => JSON.parse(file(b, 'missing', [id, alice]))
  const media = (name, status = 0) => file(b, 'media', [alice, name], '', status)
  const bytes = randomBytes(2 * chunk + 5)
  writeFileSync(original, bytes, { mode: 0o644 })
  assert.equal(mode(join(a, 'media')), 0o700)
  stage('report.pdf', 1)
  run(['allow', a, bob])
  for (const bad of ['../id', 'missing', '.hidden', 'a/b', '/etc/passwd', 'a?file', 'a%2fb']) stage(bad, 1)
  const linked = join(a, 'media', 'link')
  symlinkSync(original, linked)
  stage('link', 1)
  unlinkSync(linked)
  linkSync(original, linked)
  stage('report.pdf', 1)
  unlinkSync(linked)
  const huge = join(a, 'media', 'huge')
  writeFileSync(huge, '')
  truncateSync(huge, 2 ** 32 + 1)
  stage('huge', 1)
  unlinkSync(huge)
  file(a, 'stage', [alice, bob, nonce(), 'report.pdf'], '', 1, true)
  assert(!existsSync(join(a, 'transfers', 'snapshot')))
  const offer = stage()
  const { id } = offer
  assert.equal(offer.size, bytes.length)
  assert.equal(offer.digest, hash(bytes))
  const pieces = [bytes.subarray(0, chunk), bytes.subarray(chunk, 2 * chunk), bytes.subarray(2 * chunk)]
  assert.equal(offer.hashes, pieces.map(hash).join(''))
  assert.equal(item(a, id).state, 'pending')
  assert.equal(mode(part(a, id)), 0o600)
  assert.equal(JSON.parse(file(a, 'list'))[0].offer.hashes, '')
  unlinkSync(original)
  writeFileSync(original, 'unrelated replacement')
  assert(file(a, 'read', [id, bob, 0]).equals(pieces[0]))
  file(a, 'read', [id, bob, 3], '', 1)
  file(a, 'read', [id, bob, '18446744073709551615'], '', 1)
  run(['allow', a, carol])
  file(a, 'read', [id, carol, 0], '', 1)
  run(['disallow', a, bob])
  assert.equal(item(a, id).state, 'blocked')
  file(a, 'read', [id, bob, 0], '', 1)
  run(['allow', a, bob])

  register(offer, 1)
  run(['allow', b, alice])
  run(['allow', c, alice])
  register(offer, 1, c)
  register(offer)
  register(offer)
  register({ ...offer, message: nonce() }, 1)
  register({ ...offer, id: '../id' }, 1)
  assert.deepEqual(missing(id), [0, 1, 2])
  media(offer.name, 1)
  file(b, 'missing', [id, carol], '', 1)
  file(b, 'put', [id, alice, 0], pieces[1], 1)
  file(b, 'put', [id, alice, 2], pieces[0], 1)
  file(b, 'put', [id, alice, 0], pieces[0], 1, true)
  assert.deepEqual(missing(id), [0, 1, 2])
  assert.equal(item(b, id).verified, 0)
  file(b, 'put', [id, alice, 2], pieces[2])
  file(b, 'put', [id, alice, 0], pieces[0])
  file(b, 'put', [id, alice, 0], pieces[0])
  file(a, 'sent', [id, bob, 0])
  file(a, 'sent', [id, bob, 0])
  assert.equal(item(a, id).verified, chunk)
  assert.equal(item(b, id).verified, chunk + 5)
  assert.deepEqual(missing(id), [1])
  file(b, 'state', [id, 'interrupted'])
  assert.equal(item(b, id).state, 'interrupted')
  assert.equal(mode(part(b, id)), 0o600)
  file(b, 'publish', [id, alice], '', 1)
  file(b, 'receipt', [id, alice], '', 1)
  const partial = openSync(part(b, id), 'r+')
  writeSync(partial, Buffer.from([pieces[0][0] ^ 1]), 0, 1, 0)
  closeSync(partial)
  assert.deepEqual(missing(id), [0, 1])
  assert.equal(item(b, id).verified, 5)
  run(['disallow', b, alice])
  file(b, 'control', [id, 'resume'], '', 1)
  file(b, 'missing', [id, alice], '', 1)
  file(b, 'put', [id, alice, 0], pieces[0], 1)
  run(['allow', b, alice])
  file(b, 'control', [id, 'resume'])
  assert.deepEqual(missing(id), [0, 1])
  for (const i of [0, 1]) file(b, 'put', [id, alice, i], file(a, 'read', [id, bob, i]))
  assert.deepEqual(missing(id), [])
  assert.equal(item(b, id).verified, bytes.length)
  // Corruption outside the offered extent must not strand verified chunks.
  truncateSync(part(b, id), bytes.length + 1)
  assert.deepEqual(missing(id), [])
  assert.equal(statSync(part(b, id)).size, bytes.length)
  const table = join(b, 'transfers', id + '.hashes')
  writeFileSync(table, '0'.repeat(offer.hashes.length))
  file(b, 'missing', [id, alice], '', 1)
  register(offer)
  assert.deepEqual(missing(id), [])
  media(offer.name, 1)
  // Final approval comes after verification. Both an intervening change
  // to the pinned file and a local revocation must still veto publication.
  file(b, 'verify', [id, alice])
  const touched = openSync(part(b, id), 'r+')
  writeSync(touched, Buffer.from([pieces[2][0] ^ 1]), 0, 1, 2 * chunk)
  closeSync(touched)
  file(b, 'publish', [id, alice], '', 1)
  assert.deepEqual(missing(id), [2])
  file(b, 'put', [id, alice, 2], pieces[2])
  file(b, 'verify', [id, alice])
  file(b, 'verify', [id, alice])
  run(['disallow', b, alice])
  file(b, 'publish', [id, alice], '', 1)
  run(['allow', b, alice])
  file(b, 'publish', [id, alice])
  file(b, 'publish', [id, alice])
  assert(!existsSync(part(b, id)))
  assert.equal(item(b, id).path, offer.name)
  assert.equal(item(b, id).state, 'complete')
  assert.equal(item(b, id).receipt, false)
  assert(JSON.parse(file(b, 'work')).some(row => row.offer.id === id))
  assert(media(offer.name).equals(bytes))
  file(a, 'receipt', [id, carol], '', 1)
  file(a, 'receipt', [id, bob])
  file(a, 'receipt', [id, bob])
  assert(!existsSync(part(a, id)))
  file(b, 'receipt', [id, alice])
  assert(item(b, id).receipt)
  register(offer)
  for (const root of [a, b]) {
    assert(!existsSync(join(root, 'transfers', id + '.hashes')))
    assert(!JSON.parse(file(root, 'work')).some(row => row.offer.id === id))
  }
  assert.equal(item(b, id).state, 'complete')
  file(b, 'control', [id, 'cancel'], '', 1)
  file(a, 'read', [id, bob, 0], '', 1)

  // A conflicting destination must survive even an empty second file.
  writeFileSync(original, '')
  const empty = stage()
  register(empty)
  assert.deepEqual(missing(empty.id), [])
  file(b, 'publish', [empty.id, alice])
  assert.equal(media(item(b, empty.id).path).length, 0)
  assert(media(offer.name).equals(bytes))
  const dest = join(b, 'media', alice)
  writeFileSync(join(dest, 'local'), bytes, { mode: 0o600 })
  media('local', 1)
  media('../id', 1)
  const first = join(dest, offer.name)
  unlinkSync(first)
  writeFileSync(first, bytes, { mode: 0o600 })
  media(offer.name, 1)

  const invalid = { ...empty, id: nonce(), digest: '0'.repeat(64) }
  register(invalid)
  file(b, 'publish', [invalid.id, alice], '', 1)
  assert.notEqual(item(b, invalid.id).state, 'complete')

  writeFileSync(original, bytes)
  const cancel = stage()
  register(cancel)
  file(b, 'put', [cancel.id, alice, 0], pieces[0])
  for (const root of [a, b]) {
    file(root, 'control', [cancel.id, 'cancel'])
    file(root, 'control', [cancel.id, 'cancel'])
    file(root, 'control', [cancel.id, 'resume'], '', 1)
    assert.equal(item(root, cancel.id).state, 'cancelled')
    assert(!existsSync(part(root, cancel.id)))
  }
  register(cancel)
  assert.equal(item(b, cancel.id).state, 'cancelled')
  file(b, 'missing', [cancel.id, alice], '', 1)
  file(a, 'read', [cancel.id, bob, 0], '', 1)
  file(a, 'receipt', [cancel.id, bob], '', 1)
  // Simulate process death at each point between publication intent and
  // final checkpoint. Recovery must not create another copy or cancel a
  // file that is already visible under its authorized final name.
  for (const point of ['before-link', 'both-links', 'final-only', 'cancel', 'occupied']) {
    const next = { ...empty, id: nonce(), name: point }
    register(next)
    const source = part(b, next.id)
    const target = join(dest, point)
    const meta = join(b, 'transfers', next.id + '.meta')
    const cp = JSON.parse(readFileSync(meta))
    const st = statSync(source, { bigint: true })
    cp.target = point
    cp.stamp = [st.dev, st.ino, st.size, st.mtimeNs / 1000000000n, st.mtimeNs % 1000000000n].join(':')
    writeFileSync(meta, JSON.stringify(cp))
    if (point === 'occupied') writeFileSync(target, 'untouched')
    else if (point !== 'before-link') linkSync(source, target)
    if (point === 'final-only') unlinkSync(source)
    if (point === 'cancel') file(b, 'control', [next.id, 'cancel'], '', 1)
    assert.deepEqual(missing(next.id), [])
    file(b, 'publish', [next.id, alice])
    assert.equal(item(b, next.id).state, 'complete')
    assert(!existsSync(source))
    const name = item(b, next.id).path
    assert.equal(media(name).length, 0)
    if (point === 'occupied') assert.equal(readFileSync(target, 'utf8'), 'untouched')
    else assert.equal(name, point)
  }

  // Reserve four 4 GiB incoming offers without allocating any data. More
  // must be denied before a partial file is opened, until a slot is freed.
  const large = {
    ...offer, recipient: carol, size: 2 ** 32, hashes: '0'.repeat(64 * 2 ** 32 / chunk)
  }
  for (let i = 0; i < 4; i++) register({ ...large, id: i === 0 ? large.id : nonce() }, 0, c)
  const extra = { ...offer, id: nonce(), recipient: carol }
  register(extra, 1, c)
  assert(!existsSync(part(c, extra.id)))
  file(c, 'control', [large.id, 'cancel'])
  register(extra, 0, c)
  assert(!existsSync(join(c, 'transfers', large.id + '.hashes')))
  const before = JSON.parse(file(a, 'work'))
  const history = JSON.parse(file(a, 'list')).length
  for (let i = 0; i < 32; ++i) {
    const next = stage()
    file(a, 'control', [next.id, 'cancel'])
    assert(!existsSync(join(a, 'transfers', next.id + '.hashes')))
  }
  // Recover a crash after a durable terminal checkpoint, before unlink.
  writeFileSync(join(a, 'transfers', cancel.id + '.hashes'), cancel.hashes, { mode: 0o600 })
  assert.deepEqual(JSON.parse(file(a, 'work')), before)
  assert(!existsSync(join(a, 'transfers', cancel.id + '.hashes')))
  assert.equal(JSON.parse(file(a, 'list')).length, history + 32)
  console.log(`QFILE durable store: ${checks} process calls passed`)
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
