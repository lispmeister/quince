import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import IO from 'dht-rpc/lib/io.js'
import peer from 'dht-rpc/lib/peer.js'
import errors from 'dht-rpc/lib/errors.js'

assert(process.argv[2], 'usage: node verify.mjs PATH_TO_DHT_RPC_ADAPTER')
const adapter = resolve(process.argv[2])
const from = { host: '127.0.0.1', port: 12345 }
const to = { host: '127.0.0.2', port: 23456 }
const id = peer.id(from.host, from.port)
const current = Buffer.alloc(32, 0xee)
const previous = Buffer.alloc(32, 0xdd)
const target = Buffer.alloc(32, 0xab)
let checks = 0

function run (args, input = Buffer.alloc(0), status = 0) {
  const result = spawnSync(adapter, args.map(String), { input, timeout: 10000 })
  if (result.error) throw result.error
  assert.equal(result.status, status, `${args[0]} exited ${result.status} ${result.stderr}`)
  if (status !== 0) assert.equal(result.stdout.length, 0)
  checks++
  return result.stdout
}

// Exercise the installed IO implementation without binding, DNS, a timer,
// or a public DHT. trySend captures replies entirely in memory.
function harness (tid = 0, nodes = [], senderId = id) {
  const result = {}
  const table = { id: senderId, closest: () => nodes }
  const udx = { watchNetworkInterfaces: () => ({}) }
  const io = new IO(table, udx, {
    firewalled: false,
    onrequest: req => { result.request = req },
    onresponse: res => { result.response = res }
  })
  io.serverSocket = { trySend: buf => { result.sent = buf } }
  io._tid = tid
  io.ephemeral = !senderId
  io._secrets = [Buffer.from(previous), Buffer.from(current)]
  return { io, result }
}

function bytes (b) { return b ? Array.from(b) : null }
function address ({ host, port }) { return { host, port } }
function fields (msg) {
  const common = {
    tid: msg.tid, to: address(msg.to), id: bytes(msg.from.id),
    token: bytes(msg.token), value: bytes(msg.value)
  }
  if ('command' in msg) {
    return { ...common, internal: msg.internal, command: msg.command, target: bytes(msg.target) }
  }
  return { ...common, error: msg.error, closer_nodes: (msg.closerNodes || []).map(address) }
}

function decode (type, wire, addr = from, status = 0) {
  const out = run(['decode-' + type, addr.host, addr.port], wire, status)
  return status === 0 ? JSON.parse(out) : null
}

function receive (type, wire, tid, addr = from) {
  const { io, result } = harness(tid)
  if (type === 'response') io.createRequest(addr, null, false, 0, null, null)
  io.onmessage(io.serverSocket, wire, addr)
  return result
}

function compare (type, wire, data) {
  const encoded = run(['encode-' + type], JSON.stringify(data))
  assert.deepEqual(encoded, wire)
  const msg = receive(type, encoded, data.tid)[type]
  assert(msg)
  assert.deepEqual(decode(type, wire), fields(msg))
  return wire
}

const { io } = harness()
for (const addr of [from, to, { ...from, port: 65535 }]) {
  assert.deepEqual(run(['id', addr.host, addr.port]), peer.id(addr.host, addr.port))
  assert.deepEqual(run(['token', addr.host], current), io.token(addr, 1))
}

function request (flags, { auth, command = 253, value = Buffer.of(1, 2), senderId = id } = {}) {
  const tid = flags === 31 ? 65535 : flags
  const { io } = harness(tid, [], flags & 1 ? senderId : null)
  const internal = Boolean(flags & 4)
  const token = flags & 2 ? auth || io.token(from, 1) : null
  const req = io.createRequest(to, token, internal, command, flags & 8 ? target : null, flags & 16 ? value : null)
  const wire = req._encodeRequest(token, req.value, to, io.serverSocket)
  assert.equal(wire[1], flags)
  return compare('request', wire, {
    tid, to, id: bytes(io.table.id), token: bytes(token), value: bytes(req.value),
    internal, command, target: bytes(req.target)
  })
}

function response (flags, { code = 65536, value = Buffer.of(3, 4), nodes = [from, to], senderId = id } = {}) {
  const tid = 0x1234
  const { io, result } = harness(tid, nodes, flags & 1 ? senderId : null)
  const req = io.createRequest(from, null, true, 2, target, null)
  const error = flags & 8 ? code : 0
  req._sendReply(error, flags & 16 ? value : null, Boolean(flags & 2), Boolean(flags & 4), to, io.serverSocket)
  assert.equal(result.sent[1], flags)
  return compare('response', result.sent, {
    tid, to, id: bytes(io.table.id), token: flags & 2 ? bytes(io.token(to, 1)) : null,
    error, value: flags & 16 ? bytes(value) : null, closer_nodes: flags & 4 ? nodes : []
  })
}

let fullRequest
let fullResponse
for (let flags = 0; flags < 32; flags++) {
  fullRequest = request(flags)
  fullResponse = response(flags)
}
for (const n of [0, 252, 253, 65535, 65536, 4294967296, Number.MAX_SAFE_INTEGER]) {
  request(20, { command: n, value: Buffer.alloc(n === 0 ? 0 : 253, 0x42) })
  if (n) response(8, { code: n })
}
response(16, { value: Buffer.alloc(0) })
response(4, { nodes: Array(253).fill(from) })
request(1, { senderId: Buffer.alloc(32) })
response(1, { senderId: Buffer.alloc(32) })

// Accept both active token generations and reject a different host or a stale token.
const old = io.token(from, 0)
const now = io.token(from, 1)
request(2, { auth: old })
function checkToken (candidate, host, status) {
  run(['check', host], Buffer.concat([io._secrets[1], io._secrets[0], candidate]), status)
}
checkToken(now, from.host, 0)
checkToken(old, from.host, 0)
checkToken(now, to.host, 1)
checkToken(now.subarray(1), from.host, 1)
for (let i = 0; i < 10; i++) io._drain()
assert.deepEqual(
  run(['rotate', from.host], Buffer.concat([current, previous])),
  Buffer.concat([io.token(from, 1), io.token(from, 0)])
)
checkToken(old, from.host, 1)
checkToken(now, from.host, 0)

// The codec exposes a request token to its caller, which can return error 2
// and a new token exactly as IO.onmessage does.
const bad = Buffer.from(fullRequest)
bad[42] ^= 1
const rejected = receive('request', bad, 65535)
assert(!rejected.request)
const parsed = decode('request', bad)
run(['check', from.host], Buffer.concat([current, previous, Buffer.from(parsed.token)]), 1)
assert.deepEqual(run(['encode-response'], JSON.stringify({
  tid: parsed.tid, to: from, id: bytes(id), token: bytes(now), error: errors.INVALID_TOKEN,
  value: null, closer_nodes: []
})), rejected.sent)

for (const [type, wire] of [['request', fullRequest], ['response', fullResponse]]) {
  for (let i = 0; i < wire.length; i++) {
    const short = wire.subarray(0, i)
    assert(!receive(type, short, wire.readUInt16LE(2))[type])
    decode(type, short, from, 1)
  }
  decode(type, wire, { ...from, port: 0 }, 1)
  const reserved = Buffer.from(wire)
  reserved[1] |= 32
  decode(type, reserved, from, 1)
  decode(type, Buffer.concat([wire, Buffer.of(0)]), from, 1)
  decode(type, type === 'request' ? fullResponse : fullRequest, from, 1)
}
run(['id', '::1', 12345], Buffer.alloc(0), 1)
run(['token', from.host], Buffer.alloc(31), 1)
run(['encode-request'], JSON.stringify({ ...parsed, target: [0] }), 1)
run(['encode-response'], JSON.stringify({ ...decode('response', fullResponse), id: Array(33).fill(0) }), 1)
console.log(`DHT-RPC v3 passed ${checks} in-memory adapter checks across all request and response flags`)
