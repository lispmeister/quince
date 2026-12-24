import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import c from 'compact-encoding'
import crypto from 'hypercore-crypto'
import messages from 'hyperdht/lib/messages.js'
import Persistent from 'hyperdht/lib/persistent.js'
import constants from 'hyperdht/lib/constants.js'

assert(process.argv[2], 'usage: node verify.mjs PATH_TO_DHT_RECORDS')
const adapter = resolve(process.argv[2])
const { ANNOUNCE, UNANNOUNCE } = constants.COMMANDS
const hex = b => b.toString('hex')
const bytes = b => b ? Array.from(b) : null
let checks = 0

function run (args, input, status = 0) {
  const result = spawnSync(adapter, args.map(String), { input, timeout: 10000 })
  if (result.error) throw result.error
  assert.equal(result.status, status, `${args[0]} exited ${result.status} ${result.stderr}`)
  if (status !== 0) assert.equal(result.stdout.length, 0)
  checks++
  return result.stdout
}

// Public RFC 8032 TEST 1 and TEST 2 seeds only.
const seed = Buffer.from('9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60', 'hex')
const otherSeed = Buffer.from('4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb', 'hex')
const pair = crypto.keyPair(seed)
const other = crypto.keyPair(otherSeed)
const target = Buffer.alloc(32, 1)
const token = Buffer.alloc(32, 2)
const id = Buffer.alloc(32, 3)
const candidate = Buffer.alloc(32, 4)
const refresh = crypto.hash(candidate)
const relays = [4242, 402, 0, 65535].map((port, i) => ({ host: '127.0.0.' + (i + 1), port }))
const peer = { publicKey: pair.publicKey, relayAddresses: relays }
const bare = { publicKey: other.publicKey, relayAddresses: [] }
const self = crypto.hash(pair.publicKey)
assert.deepEqual(run(['target'], pair.publicKey), self)
run(['target'], pair.publicKey.subarray(1), 1)

function peerFields (value) {
  return { public_key: bytes(value.publicKey), relay_addresses: value.relayAddresses }
}
function fields (codec, value) {
  if (codec === 'peer') return peerFields(value)
  if (codec === 'lookup') return { peers: value.peers.map(peerFields), bump: value.bump }
  return {
    peer: value.peer && peerFields(value.peer),
    refresh: bytes(value.refresh), signature: bytes(value.signature), bump: value.bump
  }
}

function compare (codec, value) {
  const raw = codec === 'lookup'
    ? { peers: value.peers.map(v => c.encode(messages.peer, v)), bump: value.bump }
    : value
  const encoding = codec === 'lookup' ? messages.lookupRawReply : messages[codec]
  const wire = c.encode(encoding, raw)
  const encoded = run(['encode', codec], JSON.stringify(fields(codec, value)))
  assert.deepEqual(encoded, wire)
  const state = c.state(0, encoded.length, encoded)
  const js = encoding.decode(state)
  assert.equal(state.start, encoded.length)
  assert.deepEqual(JSON.parse(run(['decode', codec], wire)), fields(codec, js))
  return wire
}

compare('peer', bare)
compare('peer', peer)
compare('peer', { ...peer, relayAddresses: Array(253).fill(relays[0]) })
compare('lookup', { peers: [], bump: 0 })
const lookup = compare('lookup', { peers: [peer, bare], bump: 253 })
const legacy = lookup.subarray(0, -3)
assert.deepEqual(JSON.parse(run(['decode', 'lookup'], legacy)), fields('lookup', c.decode(messages.lookupRawReply, legacy)))
for (let flags = 0; flags < 16; flags++) {
  const wire = compare('announce', {
    peer: flags & 1 ? peer : null,
    refresh: flags & 2 ? refresh : null,
    signature: flags & 4 ? Buffer.alloc(64, 42) : null,
    bump: flags & 8 ? Number.MAX_SAFE_INTEGER : 0
  })
  assert.equal(wire[0], flags)
}

function auth (action, command, value, status = 0, topic = target, rpcToken = token, nodeId = id) {
  return run([action, command, hex(topic), hex(rpcToken), hex(nodeId)], value, status)
}

function sign (command, record, topic = target, commitment = null) {
  const ann = { peer: record, refresh: commitment, signature: null, bump: command === ANNOUNCE ? 65536 : 0 }
  const unsigned = c.encode(messages.announce, ann)
  const signer = command === ANNOUNCE ? Persistent.signAnnounce : Persistent.signUnannounce
  ann.signature = signer(topic, token, id, ann, pair)
  const js = compare('announce', ann)
  const signed = auth('sign', command, Buffer.concat([seed, unsigned]), 0, topic)
  assert.deepEqual(signed, js)
  auth('verify', command, js, 0, topic)
  auth('sign', command, Buffer.concat([otherSeed, unsigned]), 1, topic)
  return signed
}

const announcement = sign(ANNOUNCE, peer, target, refresh)
const unannouncement = sign(UNANNOUNCE, { ...peer, relayAddresses: [] })
const selfAnnouncement = sign(ANNOUNCE, peer, self)
const stored = auth('store', ANNOUNCE, announcement)
assert.deepEqual(c.decode(messages.peer, stored).relayAddresses, relays.slice(0, 3))

// Run the actual persistent handlers with local caches and a map for routing.
// The fixture has no sockets, timers for the network, or bootstrap addresses.
const routes = new Map()
const router = {
  set: (k, v) => routes.set(k, v),
  get: k => routes.get(Buffer.isBuffer(k) ? hex(k) : k),
  delete: k => routes.delete(k)
}
const cache = { maxSize: 64, maxAge: 0 }
const db = new Persistent({ id, _router: router }, {
  records: cache, bumps: cache, refreshes: cache, mutables: cache, immutables: cache
})
function handle (method, value, topic = target, rpcToken = token) {
  let reply
  db[method]({
    value, target: topic, token: rpcToken, from: relays[0],
    reply (data) { reply = data }
  })
  return reply
}

try {
  assert.equal(handle('onannounce', announcement), null)
  const found = handle('onlookup', null)
  assert.deepEqual(JSON.parse(run(['decode', 'lookup'], found)), {
    peers: [peerFields({ ...peer, relayAddresses: relays.slice(0, 3) })], bump: 65536
  })
  assert.equal(handle('onannounce', selfAnnouncement, self), null)
  assert.deepEqual(handle('onfindpeer', null, self), stored)

  for (const [command, original] of [[ANNOUNCE, announcement], [UNANNOUNCE, unannouncement]]) {
    const method = command === ANNOUNCE ? 'onannounce' : 'onunannounce'
    const changed = c.decode(messages.announce, original)
    for (const item of [
      { ...changed, peer: { ...changed.peer, publicKey: other.publicKey } },
      { ...changed, peer: { ...changed.peer, relayAddresses: relays.slice(1) } },
      { ...changed, refresh: candidate },
      { ...changed, signature: Buffer.alloc(64) },
      { ...changed, signature: null }
    ]) {
      const bad = c.encode(messages.announce, item)
      auth('verify', command, bad, 1)
      assert.equal(handle(method, bad), undefined)
    }
    auth('verify', command, original, 1, target, candidate)
    assert.equal(handle(method, original, target, candidate), undefined)
    auth('verify', command, original, 1, candidate)
    auth('verify', command, original, 1, target, token, candidate)
    auth('verify', command === ANNOUNCE ? UNANNOUNCE : ANNOUNCE, original, 1)
  }

  // Bump is an unsigned hint. The persistent handler enforces clock drift.
  const changed = c.decode(messages.announce, announcement)
  const bumped = c.encode(messages.announce, { ...changed, bump: 65537 })
  auth('verify', ANNOUNCE, bumped)
  assert.equal(handle('onannounce', bumped), null)
  assert.equal(c.decode(messages.lookupRawReply, handle('onlookup', null)).bump, 65537)

  // Check the refresh-only field codec above and the commitment transition
  // directly. The signed announce path always includes a peer.
  let replies = 0
  const req = { from: relays[0], reply () { replies++ } }
  run(['refresh'], Buffer.concat([refresh, candidate]))
  db._onrefresh(candidate, req)
  assert.equal(replies, 1)
  run(['refresh'], Buffer.concat([candidate, candidate]), 1)
  db._onrefresh(candidate, req)
  assert.equal(replies, 1)
  assert.equal(handle('onunannounce', unannouncement), null)
  assert.equal(handle('onlookup', null), null)
} finally {
  db.destroy()
}

for (let i = 0; i < announcement.length; i++) {
  const short = announcement.subarray(0, i)
  assert.throws(() => c.decode(messages.announce, short))
  run(['decode', 'announce'], short, 1)
}
for (const length of [31, 33]) {
  const bad = { ...peer, publicKey: Buffer.alloc(length) }
  run(['encode', 'peer'], JSON.stringify(peerFields(bad)), 1)
}
run(['decode', 'announce'], Buffer.of(16), 1)
run(['decode', 'lookup'], Buffer.of(254, 1, 0, 16, 0), 1)
console.log(`HyperDHT signed records passed ${checks} local adapter checks`)
