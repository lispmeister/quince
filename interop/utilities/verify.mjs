import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import b4a from 'b4a'
import c from 'compact-encoding'
import net from 'compact-encoding-net'
import bitfield from 'compact-encoding-bitfield'
import bogon from 'bogon'
import NatSampler from 'nat-sampler'
import z32 from 'z32'

const input = []
const expected = []
function compare(request, response) {
  input.push(request)
  expected.push(response)
}
for (let length = 0; length <= 256; length++) {
  const raw = randomBytes(length)
  const copy = b4a.alloc(length)
  b4a.copy(raw, copy)
  const id = z32.encode(raw)
  assert(b4a.equals(copy, z32.decode(id)))
  compare('z32 ' + b4a.toString(copy, 'hex') + ' ' + id, id + ' ' + b4a.toString(b4a.concat([raw, copy]), 'hex'))
}
for (const bad of ['!!!', '~~~', 'I1I1I1']) {
  assert.throws(() => z32.decode(bad))
  compare('z32 00 ' + bad, 'invalid')
}
for (const bad of ['y', 'yb', 'y'.repeat(51) + 'b']) compare('z32 00 ' + bad, 'invalid')
for (let width = 0; width <= 64; width++) {
  const flags = (1n << BigInt(width)) - 1n
  const raw = Buffer.alloc(8)
  raw.writeBigUInt64LE(flags)
  const codec = bitfield(width)
  const encoded = c.encode(codec, raw.subarray(0, Math.ceil(width / 8)))
  assert.deepEqual(c.decode(codec, encoded), raw.subarray(0, width <= 8 ? 1 : encoded.length - 1))
  compare('flags ' + width + ' ' + flags, encoded.toString('hex'))
  assert.throws(() => c.decode(codec, encoded.subarray(0, -1)))
}
assert.throws(() => bitfield(65))
compare('flags 65 0', 'invalid')
compare('flags 6 255', 'invalid')
for (const host of ['0.0.0.0', '127.0.0.1', '192.0.2.3', '255.255.255.255', '::', '::1', '2001:db8::1', 'fe80::a:b:c']) {
  for (const port of [0, 1, 256, 49737, 65535]) {
    const encoded = c.encode(net.ipAddress, { host, port })
    assert.deepEqual(c.encode(net.ipAddress, c.decode(net.ipAddress, encoded)), encoded)
    compare('ip ' + port + ' ' + host, encoded.toString('hex'))
  }
}
compare('ip 65536 127.0.0.1', 'invalid')
compare('ip 1 256.0.0.1', 'invalid')
function scope(host) {
  return bogon.isPrivate(host) ? 'private' : bogon.isReserved(host) ? 'reserved' : 'public'
}
for (const host of ['::', '::1', '::ffff:7f00:1', '100::1', '2001:10::', '2001:2f::1',
  '2001:db8::1', '2001:db9::1', 'fc00::', 'fe80::', 'ff00::1', '127.0.0.1',
  '172.15.0.0', '172.16.0.0', '192.168.0.1', '192.0.2.1', '203.0.113.1',
  '198.51.100.0', '169.254.0.0', '198.19.1.1', '100.63.0.0', '100.64.1.1',
  '100.128.0.0', '10.0.0.1', '224.0.0.1', '0.0.0.0', '255.255.255.255']) {
  compare('nat 0 ' + host, scope(host))
}
const sample = new NatSampler()
for (let i = 0; i < 400; i++) {
  const host = '192.0.2.' + (1 + (i % 41 < 22 ? 0 : i % 7))
  const port = i % 70 > 40 ? 10000 + (i % 29) : 9000
  const hits = sample.add(host, port)
  compare('nat ' + port + ' ' + host, [scope(host), hits, sample.host ?? '-', sample.port, sample.size].join(' '))
}
const result = spawnSync(process.argv[2], [], { input: input.join('\n'), encoding: 'utf8' })
assert.equal(result.status, 0, result.stderr)
const actual = result.stdout.split('\n')
assert.equal(actual.pop(), '')
assert.equal(actual.length, input.length)
for (const [i, line] of actual.entries()) assert.equal(line, expected[i], input[i])
console.log('Verified', input.length, 'byte, key, bitfield and network fixtures')
