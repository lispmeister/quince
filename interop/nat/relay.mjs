// Run only in verify.py's isolated network. The driver supplies two public
// keys. The relay learns each pairing token exclusively over authenticated
// HyperDHT control streams and never prints any credentials.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { once } from 'node:events'
import HyperDHT from 'hyperdht'
import relay from 'blind-relay'

const require = createRequire(import.meta.url)
assert.equal(require('hyperdht/package.json').version, '6.29.0')
assert.equal(require('blind-relay/package.json').version, '1.4.0')
const host = '192.0.2.1'
const permitted = process.argv.slice(2)
assert.equal(permitted.length, 2)
for (const key of permitted) assert.match(key, /^[0-9a-f]{64}$/)
assert.notEqual(permitted[0], permitted[1])
const dht = new HyperDHT({
  host, port: [0, 0], bootstrap: [], nodes: [], firewalled: true,
  ephemeral: true, connectionKeepAlive: false
})
await dht.fullyBootstrapped()
assert.equal(dht.bootstrapNodes.length, 0)
assert.equal(dht.address().host, host)
const service = new relay.Server({ createStream: opts => dht.createRawStream({ ...opts, framed: true }) })
const closed = []
const server = dht.createServer({
  firewall(key, payload, from) {
    const index = permitted.indexOf(key.toString('hex'))
    return index < 0 || from.host !== '192.0.2.' + (index + 2)
  },
  holepunch: false, shareLocalAddress: false
}, socket => {
  // The client tears down its control UDX stream when mail delivery ends.
  socket.on('error', () => {})
  const session = service.accept(socket, { id: socket.remotePublicKey })
  session.on('error', () => {})
  const index = permitted.indexOf(socket.remotePublicKey.toString('hex'))
  assert(index >= 0)
  const { remoteHost, remotePort } = socket.rawStream
  const side = index + 1
  session.once('pair', (owner, token, stream, id) => {
    assert.equal(token.length, 32)
    assert(!token.equals(Buffer.alloc(32)))
    assert.notEqual(id, socket.rawStream.remoteId)
    assert.notEqual(stream.id, socket.rawStream.id)
    stream.once('close', () => {
      assert.equal(stream.remoteHost, remoteHost)
      assert.equal(stream.remotePort, remotePort)
      assert(stream.bytesReceived > 0)
      closed.push({ side, owner, token, bytes: stream.bytesReceived })
      if (closed.length % 2 !== 0) return
      const [a, b] = closed.slice(-2)
      assert.notEqual(a.side, b.side)
      assert.notEqual(a.owner, b.owner)
      assert(a.token.equals(b.token))
      if (closed.length === 4) assert(!a.token.equals(closed[0].token), 'pairing credential was reused')
      console.log('forwarded', a.bytes + b.bytes, a.owner ? a.side : b.side)
    })
  })
})
await server.listen()
console.log('ready', dht.address().port, server.publicKey.toString('hex'))
await once(process, 'SIGTERM')
assert.equal(closed.length, 4)
assert.equal([...service.sessions].length, 0)
await service.close()
await dht.destroy()
