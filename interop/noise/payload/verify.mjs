import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import c from 'compact-encoding'
import messages from 'hyperdht/lib/messages.js'

assert(process.argv[2], 'usage: node verify.mjs PATH_TO_NOISE_PAYLOAD')
const adapter = resolve(process.argv[2])
const { noisePayload } = messages
let checks = 0

function run (args, input, status = 0) {
  const result = spawnSync(adapter, args.map(String), { input, timeout: 10000 })
  if (result.error) throw result.error
  assert.equal(result.status, status, `${args[0]} exited ${result.status} ${result.stderr}`)
  if (status !== 0) assert.equal(result.stdout.length, 0)
  checks++
  return result.stdout
}

// The Blood adapter accepts snake_case field names and JSON byte arrays.
function fields (value) {
  if (Buffer.isBuffer(value)) return Array.from(value)
  if (Array.isArray(value)) return value.map(fields)
  if (!value || typeof value !== 'object') return value
  const out = {}
  for (const [k, v] of Object.entries(value)) {
    out[k.replace(/[A-Z]/g, s => '_' + s.toLowerCase())] = fields(v)
  }
  return out
}

const defaults = {
  version: 1,
  error: 0,
  firewall: 0,
  holepunch: null,
  addresses4: [],
  addresses6: [],
  udx: null,
  secretStream: null,
  relayThrough: null,
  relayAddresses: null
}

function decode (bytes, start = 0) {
  const state = c.state(start, bytes.length, bytes)
  const expected = noisePayload.decode(state)
  const actual = JSON.parse(run(['decode', start], bytes))
  assert.deepEqual(actual.value, fields(expected))
  assert.equal(actual.offset, state.start)
  return actual
}

function compare (props) {
  const value = { ...defaults, ...props }
  const state = c.state()
  noisePayload.preencode(state, value)
  state.buffer = Buffer.alloc(state.end)
  noisePayload.encode(state, value)
  assert.equal(state.start, state.end)
  const encoded = run(['encode'], JSON.stringify(fields(value)))
  assert.deepEqual(encoded, state.buffer)
  const prefixed = Buffer.concat([Buffer.of(42), encoded, Buffer.of(254, 1)])
  assert.equal(decode(prefixed, 1).offset, 1 + state.end)
  return encoded
}

function reject (bytes) {
  assert.throws(() => c.decode(noisePayload, bytes))
  run(['decode', 0], bytes, 1)
}

// Cases from hyperdht/test/messages.js including the newer-version fallback.
const address = { host: '127.0.0.1', port: 10240 }
const relay = {
  peerAddress: { host: '1.2.3.4', port: 1425 },
  relayAddress: { host: '4.56.2.1', port: 4244 }
}
const holepunch = { id: 10, relays: [relay] }
compare({})
compare({ firewall: 2, holepunch, addresses4: [address] })
compare({ firewall: 2, relayAddresses: [address] })
compare({ firewall: 2, addresses4: [{ ...address, port: 10241 }] })
compare({ firewall: 2, addresses6: [{ host: '0:0:0:0:0:0:0:1', port: 42420 }] })
assert.equal(decode(Buffer.from([2, 3, 4, 5, 6, 7, 8, 9])).offset, 1)
assert.equal(decode(Buffer.from([253, 0, 1, 0, 0])).offset, 3)

// Exercise every flag combination and both meanings of an empty array.
const relayThrough = { version: 1, publicKey: Buffer.alloc(32, 0xab), token: Buffer.alloc(32, 0xcd) }
let full
for (let flags = 0; flags < 128; flags++) {
  full = compare({
    error: 3,
    firewall: 2,
    holepunch: flags & 1 ? { id: 65536, relays: [relay, relay] } : null,
    addresses4: flags & 2 ? [address, { host: '192.0.2.2', port: 65535 }] : [],
    addresses6: flags & 4 ? [{ host: '2001:db8::1', port: 0 }] : [],
    udx: flags & 8 ? { version: 1, reusableSocket: Boolean(flags & 1), id: 253, seq: Number.MAX_SAFE_INTEGER } : null,
    secretStream: flags & 16 ? { version: 1 } : null,
    relayThrough: flags & 32 ? relayThrough : null,
    relayAddresses: flags & 64 ? flags & 1 ? [address] : [] : null
  })
  assert.equal(full[1], flags)
}
compare({ error: 252, firewall: 252, holepunch: { id: 252, relays: [] } })
compare({ addresses4: Array(253).fill(address) })

// Encoders always advertise v1. Decoders preserve nested versions, ignore
// unrecognized flags, and tolerate non-minimal uint encodings.
compare({
  version: 2,
  udx: { version: 2, reusableSocket: false, id: 0, seq: 4294967296 },
  secretStream: { version: 2 },
  relayThrough: { ...relayThrough, version: 2 }
})
decode(Buffer.from([1, 0x98, 3, 1, 7, 254, 2, 0, 0, 0, 8, 9, 4, 99]))
decode(Buffer.from([253, 1, 0, 253, 0, 0, 253, 253, 0, 1]))
decode(Buffer.concat([Buffer.of(1, 32, 0, 0, 7, 42), Buffer.alloc(64)]))
for (let i = 0; i < full.length; i++) reject(full.subarray(0, i))
reject(Buffer.from([1, 2, 0, 0, 254, 1, 0, 16, 0])) // count > 0x100000

for (const n of [31, 33]) {
  const value = { ...defaults, relayThrough: { ...relayThrough, token: Buffer.alloc(n) } }
  assert.throws(() => c.encode(noisePayload, value))
  run(['encode'], JSON.stringify(fields(value)), 1)
}

// The JS preencoder reserves only one byte each for error and firewall.
// Blood rejects wider values instead of returning a truncated frame.
for (const name of ['error', 'firewall']) {
  const value = { ...defaults, [name]: 253 }
  const state = c.state()
  noisePayload.preencode(state, value)
  state.buffer = Buffer.alloc(state.end)
  noisePayload.encode(state, value)
  assert(state.start > state.end)
  run(['encode'], JSON.stringify(fields(value)), 1)
}

console.log(`HyperDHT Noise payloads passed ${checks} adapter checks across all 128 flag combinations`)
