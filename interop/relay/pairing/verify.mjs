import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { resolve } from 'node:path'
import { setImmediate } from 'node:timers/promises'
import c from 'compact-encoding'
import Protomux from 'protomux'
import relay from 'blind-relay'

assert(process.argv[2], 'usage: node verify.mjs PATH_TO_RELAY_PAIRING')
const adapter = resolve(process.argv[2])
const ids = [Buffer.alloc(32, 0x11), Buffer.alloc(32, 0x22)]
const token = Buffer.alloc(32, 0x42)
const unknown = Buffer.alloc(32, 0x77)
const hex = data => data.toString('hex')
const bytes = event => Buffer.from(event.hex, 'hex')
const step = (side, action, data = Buffer.alloc(0), role = false, id = 0) => ({
  side, action, hex: hex(data), role, id
})
const opens = [step(0, 'open'), step(1, 'open')]
let checks = 0

function run (args, input, status = 0) {
  const result = spawnSync(adapter, args, { input, timeout: 10000 })
  if (result.error) throw result.error
  assert.equal(result.status, status, `${args[0]} exited ${result.status} ${result.stderr}`)
  checks++
  return result.stdout
}

// Replay prior commands plus each newly captured frame in a fresh adapter.
function trace (mode, steps, status = 0) {
  const result = run([mode, ...ids.map(hex)], JSON.stringify(steps), status)
  return status === 0 ? JSON.parse(result) : []
}

class Transport extends EventEmitter {
  userData = null
  writes = []
  write (data) { this.writes.push(Buffer.from(data)); return true }
  next () { assert(this.writes.length); return this.writes.shift() }
  receive (data) { this.emit('data', data) }
}

function open (mode, streams) {
  const commands = opens.slice()
  const writes = trace(mode, commands)
  for (const [i, stream] of streams.entries()) {
    const remote = stream.next()
    assert.deepEqual(bytes(writes[i]), remote)
    stream.receive(bytes(writes[i]))
    commands.push(step(i, 'recv', remote))
  }
  assert.deepEqual(trace(mode, commands).slice(-2).map(e => e.action), ['open', 'open'])
  return commands
}

// Real JS clients talk to the Blood server. Only stream IDs cross the
// control channel. No UDP sockets are created in these pairing tests.
async function clients (firstRole) {
  const streams = [new Transport(), new Transport()]
  const clients = streams.map((stream, i) => new relay.Client(stream, { id: ids[i] }))
  const commands = open('server', streams)
  const replies = []
  for (const [side, client] of clients.entries()) {
    const role = side === 0 ? firstRole : !firstRole
    const request = client.pair(role, token, { id: side + 1 })
    request.on('error', assert.fail).on('data', id => { replies[side] = id })
    await setImmediate()
    commands.push(step(side, 'recv', streams[side].next()))
  }
  const events = trace('server', commands)
  assert.deepEqual(events.slice(-4, -2), [step(0, 'pair', token, firstRole, 1), step(1, 'pair', token, !firstRole, 2)])
  for (const reply of events.slice(-2)) streams[reply.side].receive(bytes(reply))
  await setImmediate()
  assert.deepEqual(replies, firstRole ? [4, 3] : [3, 4])
  clients[0].unpair(unknown)
  commands.push(step(0, 'recv', streams[0].next()))
  assert.equal(trace('server', commands).at(-1).action, 'unknown')
  clients[1].unpair(token)
  commands.push(step(1, 'recv', streams[1].next()))
  assert.equal(trace('server', commands).at(-1).action, 'unpair')
  clients[0].destroy()
  commands.push(step(0, 'recv', streams[0].next()))
  assert.equal(trace('server', commands).at(-1).action, 'close')
  clients[1].destroy()
}

// The JS server uses a test stream factory to observe the two relayTo calls.
class RelayStream extends EventEmitter {
  constructor (id) { super(); this.id = id }
  relayTo (other) { this.remote = other.id }
  destroy () { this.emit('close') }
}

async function server (firstRole) {
  const links = []
  const streams = [new Transport(), new Transport()]
  const server = new relay.Server({
    createStream () {
      const stream = new RelayStream(links.length + 3)
      links.push(stream)
      return stream
    }
  })
  const sessions = streams.map((s, i) => server.accept(s, { id: ids[i] }))
  const commands = open('client', streams)
  const idsSeen = []
  for (const [i, s] of sessions.entries()) {
    s.on('pair', (role, key, stream, id) => {
      assert.equal(role, i === 0 ? firstRole : !firstRole)
      assert.deepEqual(key, token)
      idsSeen[i] = id
    })
    commands.push(step(i, 'pair', token, i === 0 ? firstRole : !firstRole, 253 + i))
    const write = trace('client', commands).at(-1)
    streams[i].receive(bytes(write))
  }
  assert.deepEqual(idsSeen, [253, 254])
  assert.deepEqual(links.map(s => s.remote), [4, 3])
  for (const [side, transport] of streams.entries()) commands.push(step(side, 'recv', transport.next()))
  const pairs = trace('client', commands).slice(-2)
  assert.deepEqual(pairs, [
    step(0, 'pair', token, firstRole, firstRole ? 4 : 3),
    step(1, 'pair', token, !firstRole, firstRole ? 3 : 4)
  ])
  for (const [side, session] of sessions.entries()) {
    commands.push(step(side, 'unpair', token))
    streams[side].receive(bytes(trace('client', commands).at(-1)))
    assert.equal(session._streams.size, 0)
    commands.push(step(side, 'close'))
    const close = bytes(trace('client', commands).at(-1))
    assert.deepEqual(close, Buffer.of(0, 3, 1))
    streams[side].receive(close)
    assert(session.closed)
  }
  await server.close()
}

for (const role of [true, false]) {
  await clients(role)
  await server(role)
}

// The pinned mux produces a batched open, message and close with a raw handshake.
const stream = new Transport()
const mux = new Protomux(stream)
const channel = mux.createChannel({ protocol: 'blind-relay', id: ids[0], handshake: c.raw })
const pair = channel.addMessage({ encoding: relay.messages.pair })
mux.cork()
channel.open(Buffer.of(42))
pair.send({ isInitiator: true, token, id: 65536, seq: 0 })
channel.close()
mux.uncork()
const batch = stream.next()
assert.deepEqual(run(['batch'], batch), batch)
assert.deepEqual(trace('server', [...opens, step(0, 'recv', batch)]).slice(-3), [
  step(0, 'open', Buffer.of(42)), step(0, 'pair', token, true, 65536), step(0, 'close')
])

// Reject an unsupported channel in either direction.
const unsupported = new Transport()
const foreign = new Protomux(unsupported).createChannel({ protocol: 'other' })
foreign.open()
const refusal = bytes(trace('client', [...opens, step(0, 'recv', unsupported.next())]).at(-1))
unsupported.receive(refusal)
assert.equal(await foreign.fullyOpened(), false)
const rejecting = new Transport()
new Protomux(rejecting)
rejecting.receive(bytes(trace('client', opens)[0]))
await setImmediate()
assert.equal(trace('client', [...opens, step(0, 'recv', rejecting.next())]).at(-1).action, 'refused')
trace('client', [...opens, step(0, 'pair', token.subarray(1), true, 1)], 1)
trace('client', [...opens, step(0, 'pair', token, true, 1), step(0, 'pair', token, false, 2)], 1)
for (const bad of [Buffer.of(0, 0, 0, 1, 0), Buffer.of(0, 0, 1, 2, 1), Buffer.of(1)]) {
  run(['batch'], bad, 1)
}
console.log(`Protomux and blind relay passed ${checks} local adapter checks with both JS roles`)
