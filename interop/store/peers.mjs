import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import test from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import crypto from 'hypercore-crypto'

assert(process.argv[3], 'Usage: node interop/store/peers.mjs PATH_TO_QUINCE PATH_TO_STORE_ADAPTER')
const cli = resolve(process.argv[2])
const adapter = resolve(process.argv[3])
const host = '127.0.0.1'
const env = { PATH: '' }

function execute(bin, args, expected = 0, input = '') {
  const result = spawnSync(bin, args, { env, input, timeout: 10000, encoding: 'utf8' })
  assert.ifError(result.error)
  assert.equal(result.status, expected, args[1] + ' ' + result.stderr)
  return expected ? result.stderr : result.stdout.trim()
}

const local = (...args) => execute(cli, args)
const peer = (...args) => JSON.parse(local(args[0], 'peers', ...args.slice(1)))
const list = root => local(root, 'introductions').split('\n').filter(Boolean).map(line => JSON.parse(line))
const queued = root => JSON.parse(execute(adapter, ['intro-queue', root]))
const receive = (root, sender, request, status) =>
  execute(adapter, ['intro-receive', root, sender], status, JSON.stringify(request))
const statement = req => Buffer.from(['QINTRO/1', req.id, req.introducer, req.target, req.peer, req.issued, req.expires, ''].join('\n'))

function setup(t) {
  const base = mkdtempSync(join(realpathSync(tmpdir()), 'quince-introductions-'))
  // A later t.after hook would run after directory removal. Stop all
  // account writers first, including agents still starting on test failure.
  const children = []
  t.after(async () => {
    for (const { child } of children) {
      if (child.exitCode === null && child.signalCode === null) child.kill()
    }
    await Promise.all(children.map(({ exit }) => exit))
    rmSync(base, { recursive: true, force: true })
  })
  const [a, b, c] = ['a', 'b', 'c'].map(name => join(base, name))
  const [alice, bob, carol] = [a, b, c].map(root => local(root, 'init'))
  return {
    a, b, c, alice, bob, carol,
    start: (...args) => start(children, ...args),
    agent: root => agent(children, root)
  }
}

async function start(children, ...args) {
  const child = spawn(cli, args, { env, timeout: 20000, stdio: ['ignore', 'pipe', 'ignore'] })
  const exit = once(child, 'close')
  children.push({ child, exit })
  const stream = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  const { done, value } = await stream.next()
  assert(!done, args[1] + ' unexpectedly exited')
  return { output: value, exit }
}

async function agent(children, root) {
  const token = local(root, 'token')
  const { output } = await start(children, root, 'agent', '0', '0')
  const url = 'http://' + host + ':' + JSON.parse(output).http_port + '/api/'
  return async (path, method = 'GET', body, status = 200) => {
    const headers = { 'Content-Type': 'application/json' }
    if (status !== 401) headers.Authorization = 'Bearer ' + token
    const response = await fetch(url + path, {
      method, headers, body: typeof body === 'string' ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(5000)
    })
    const text = await response.text()
    assert.equal(response.status, status, path + ' ' + text.slice(0, 100))
    return JSON.parse(text)
  }
}

test('peer aliases require key confirmation, preserve queued destinations and grant no permission', async t => {
  const { a, bob, carol, agent } = setup(t)
  const api = await agent(a)
  await api('peers', 'POST', { key: bob }, 401)
  await api('peers', 'POST', { key: bob, rogue: 1 }, 400)
  await api('peers', 'POST', '{"key":"' + bob + '","key":"' + carol + '"}', 400)
  assert.equal(peer(a, 'alias', 'review', bob).allowed, false)
  assert.equal(local(a, 'contacts'), '')
  execute(cli, [a, 'enqueue', 'review', 'subject', 'body'], 1)
  execute(cli, [a, 'configure', '-'], 0, '{"username":"alice"}')
  assert.equal(JSON.parse(local(a, 'config')).peers.review, bob)
  assert.equal((await api('peers', 'POST', { key: bob })).allowed, true)
  assert.equal((await api('peers/review')).key, bob)
  writeFileSync(join(a, 'media', 'test.bin'), 'payload')
  local(a, 'enqueue', 'review', 'Review', 'quince:/media/test.bin', '--file', 'test.bin')
  const stale = execute(cli, [a, 'peers', 'alias', 'review', carol], 1)
  assert(stale.includes(bob) && stale.includes(carol))
  const update = JSON.stringify({ peers: { review: carol } })
  assert(execute(cli, [a, 'configure', '-'], 1, update).includes(bob))
  const path = 'peers/' + carol + '/alias'
  const conflict = await api(path, 'POST', { alias: 'review', replace: carol }, 422)
  assert.equal(conflict.currentKey, bob)
  assert.equal(conflict.requestedKey, carol)
  assert.equal((await api(path, 'POST', { alias: 'review', replace: bob })).allowed, false)
  assert.equal(peer(a, 'show', 'review').key, carol)
  assert.equal(JSON.parse(local(a, 'config')).username, 'alice')
  assert.equal(JSON.parse(local(a, 'queue', '--all')).to, bob)
  await api('peers/review', 'DELETE', undefined, 422)
  const revoked = await api('peers/' + bob, 'DELETE')
  assert.equal(revoked.allowed, false)
  assert.equal(revoked.blockedMail, 1)
  assert.equal(revoked.blockedTransfers, 1)
  assert.equal(revoked.presence.reachable, false)
  assert.equal(local(a, 'contacts'), '')
  assert.equal((await api('peers')).peers.length, 2)
  await api(path + '/review', 'DELETE')
  await api('peers/review', 'GET', undefined, 404)
})

test('three accounts require explicit local acceptance and a separate reciprocal grant', async t => {
  const { a, b, c, alice, bob, carol, start } = setup(t)
  local(a, 'allow', bob)
  execute(cli, [a, 'introduce', bob, carol], 1)
  local(a, 'allow', carol)
  const intro = JSON.parse(local(a, 'introduce', bob, carol))
  assert.equal(intro.expires - intro.issued, 86400)
  assert(crypto.verify(statement(intro), Buffer.from(intro.signature, 'hex'), Buffer.from(alice, 'hex')))
  assert.deepEqual(queued(a), [intro])
  receive(b, alice, intro, 1)
  local(b, 'allow', alice)
  local(c, 'allow', alice)
  receive(b, carol, intro, 1)
  receive(c, alice, intro, 1)
  for (const changed of [{ peer: 'f'.repeat(64) }, { expires: intro.expires + 1 },
    { signature: '0'.repeat(128) }, { id: 'b'.repeat(32) }, { id: '../contacts' }]) {
    receive(b, alice, { ...intro, ...changed }, 1)
  }
  assert.deepEqual(list(b), [])
  receive(b, alice, intro)
  receive(b, alice, intro)
  // A valid new signature still cannot change the contents of a used ID.
  const changed = { ...intro, expires: intro.expires - 1 }
  const secret = Buffer.from(readFileSync(join(a, 'id'), 'utf8'), 'hex')
  try { changed.signature = crypto.sign(statement(changed), secret).toString('hex') }
  finally { secret.fill(0) }
  receive(b, alice, changed, 1)
  assert.deepEqual(list(b), [{ request: intro, state: 'pending' }])
  execute(cli, [b, 'enqueue', carol, 'before approval', 'blocked'], 1)
  execute(adapter, ['intro-delivered', a, intro.id])
  execute(adapter, ['intro-delivered', a, intro.id])
  assert.deepEqual(queued(a), [])
  local(b, 'introductions', 'accept', intro.id)
  assert.equal(peer(b, 'show', carol).allowed, true)
  receive(b, alice, intro)
  assert.equal(list(b)[0].state, 'accepted')
  execute(cli, [b, 'introductions', 'accept', intro.id], 1)
  const denied = await start(c, 'receive', host, '0')
  execute(cli, [b, 'send', carol, host, denied.output, 'one-way approval', 'blocked'], 75)
  assert.deepEqual(await denied.exit, [1, null])
  assert.equal(local(c, 'inbox'), '')
  local(c, 'peers', 'add', bob)
  const ready = await start(c, 'receive', host, '0')
  const result = local(b, 'send', carol, host, ready.output, 'approved', 'mutual')
  assert.deepEqual(await ready.exit, [0, null])
  assert.equal(result, 'sent ' + local(c, 'inbox'))
})

test('delegation applies only to new requests and cannot undo rejection or revocation', async t => {
  const { a, b, alice, bob, carol, agent } = setup(t)
  const send = await agent(a)
  const api = await agent(b)
  const delegate = 'peers/' + alice + '/delegate'
  local(a, 'allow', bob)
  local(a, 'allow', carol)
  await api(delegate, 'POST', { enabled: true }, 422)
  local(b, 'allow', alice)
  await api('introductions', 'GET', undefined, 401)
  const req = await send('introductions', 'POST', { target: bob, peer: carol }, 202)
  receive(b, alice, req)
  assert.equal((await api('introductions')).introductions[0].state, 'pending')
  await api(delegate, 'POST', { enabled: true })
  receive(b, alice, req)
  assert.equal(local(b, 'contacts'), alice)
  await api('introductions/' + req.id + '/reject', 'POST')
  receive(b, alice, req, 1)
  assert.equal(list(b)[0].state, 'rejected')
  const second = JSON.parse(local(a, 'introduce', bob, carol))
  receive(b, alice, second)
  assert.equal(list(b).find(item => item.request.id === second.id).state, 'delegated')
  assert.equal(peer(b, 'show', carol).allowed, true)
  local(b, 'peers', 'revoke', carol)
  receive(b, alice, second, 1)
  receive(b, alice, JSON.parse(local(a, 'introduce', bob, carol)), 1)
  assert.equal(peer(b, 'show', carol).allowed, false)
  local(b, 'disallow', alice)
  assert.equal(peer(b, 'add', alice).delegated, false)
  assert.equal(local(b, 'contacts'), alice)
  local(a, 'disallow', carol)
  assert.deepEqual(queued(a), [])
})

test('expiry is checked at reception, delivery retry and approval', async t => {
  const { a, b, alice, bob, carol, agent } = setup(t)
  local(a, 'allow', bob)
  local(a, 'allow', carol)
  local(b, 'allow', alice)
  const api = await agent(b)
  for (const ttl of ['0', '604801']) execute(cli, [a, 'introduce', bob, carol, ttl], 1)
  const short = JSON.parse(local(a, 'introduce', bob, carol, '2'))
  receive(b, alice, short)
  await sleep(2200)
  assert.equal(list(b)[0].state, 'expired')
  assert.deepEqual(queued(a), [])
  receive(b, alice, short, 1)
  await api('introductions/' + short.id + '/accept', 'POST', {}, 422)
  const fresh = JSON.parse(local(a, 'introduce', bob, carol))
  receive(b, alice, fresh)
  assert.equal((await api('introductions/' + fresh.id + '/accept', 'POST')).accepted, true)
  assert.equal(peer(b, 'show', carol).allowed, true)
})

test('a failed decision write grants no access and interrupted approval needs local confirmation', t => {
  const { a, b, alice, bob, carol } = setup(t)
  local(a, 'allow', bob)
  local(a, 'allow', carol)
  local(b, 'allow', alice)
  const request = JSON.parse(local(a, 'introduce', bob, carol))
  receive(b, alice, request)
  const command = 'ulimit -c 0; ulimit -f 0; trap "" XFSZ; exec "$@"'
  execute('/bin/bash', ['-c', command, 'quince', cli, b, 'introductions', 'accept', request.id], 1)
  assert.equal(list(b)[0].state, 'pending')
  assert.equal(local(b, 'contacts'), alice)
  // Recreate process death between syncing the decision and creating
  // the grant marker. An identical remote retry cannot add this key.
  const path = join(b, 'intro-in', request.id + '.msg')
  writeFileSync(path, JSON.stringify({ request, state: 'accepted' }))
  receive(b, alice, request)
  assert.equal(list(b)[0].state, 'pending')
  assert.equal(local(b, 'contacts'), alice)
  local(b, 'introductions', 'accept', request.id)
  assert.equal(list(b)[0].state, 'accepted')
  assert(peer(b, 'show', carol).allowed)
})
