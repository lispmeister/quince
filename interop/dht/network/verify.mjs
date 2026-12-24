import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { test } from 'node:test'
import c from 'compact-encoding'
import DHT from 'hyperdht'
import Table from 'kademlia-routing-table'
import Persistent from 'hyperdht/lib/persistent.js'
import messages from 'hyperdht/lib/messages.js'
import { COMMANDS } from 'hyperdht/lib/constants.js'
import peer from 'dht-rpc/lib/peer.js'

const host = '127.0.0.1'

async function localNode(t) {
  const temp = createSocket('udp4')
  temp.bind(0, host)
  await once(temp, 'listening')
  const { port } = temp.address()
  temp.close()
  await once(temp, 'close')
  const node = DHT.bootstrapper(port, host, { host, bootstrap: [], nodes: [] })
  t.after(() => node.destroy())
  await node.fullyBootstrapped()
  assert(node.id)
  return node
}

test('isolated bootstrap, signed announcements, lookup and withdrawal in both directions',
  { timeout: 25000 }, async t => {
    const seed = await localNode(t)
    const second = await localNode(t)
    const seedAddress = { host, port: seed.port }
    await second.ping(seedAddress)
    assert(seed.table.has(second.id), 'the seed learned the second node')
    const proc = spawn(process.argv[2], [String(seed.port)], { stdio: ['ignore', 'pipe', 'inherit'] })
    const exit = once(proc, 'close')
    t.after(async () => { proc.kill(); await exit })
    const lines = createInterface({ input: proc.stdout })
    const [line] = await Promise.race([
      once(lines, 'line'),
      exit.then(([code]) => { throw Error('Blood network participant exited during bootstrap: ' + code) })
    ])
    const [port, count] = line.split(' ').map(Number)
    const address = { host, port }
    const id = peer.id(host, port)
    assert.equal(count, 2, 'Blood queried a second peer learned through FIND_NODE')
    assert(seed.table.has(id))
    assert(second.table.has(id))
    assert.deepEqual((await seed.ping(address)).from.id, id)

    const routing = new Table(id)
    routing.add({ id: seed.id, port: seed.port })
    routing.add({ id: second.id, port: second.port })
    const keys = DHT.keyPair()
    for (const find of [false, true]) {
      const target = find ? DHT.hash(keys.publicKey) : Buffer.alloc(32, 99)
      const read = () => second.request({ target, command: find ? COMMANDS.FIND_PEER : COMMANDS.LOOKUP }, address)
      const lookup = await read()
      assert.equal(lookup.value, null)
      assert.deepEqual(lookup.from.id, id)
      assert.equal(lookup.token.length, 32)
      assert.deepEqual(lookup.closerNodes.map(n => n.port), routing.closest(target).map(n => n.port))
      assert(lookup.closerNodes.every(n => n.host === host))
      const record = { publicKey: keys.publicKey, relayAddresses: [seedAddress] }
      const ann = { peer: record, bump: 0 }
      const token = lookup.token
      const publish = (command, value, credential = token) =>
        second.request({ target, command, value, token: credential }, address, { retry: false })
      ann.signature = Persistent.signAnnounce(target, token, id, ann, keys)
      const value = c.encode(messages.announce, ann)
      const badToken = Buffer.from(token)
      badToken[0] ^= 1
      const denied = await publish(COMMANDS.ANNOUNCE, value, badToken)
      assert.equal(denied.error, 2)
      assert.deepEqual(denied.token, token)
      const changed = Buffer.from(value)
      changed[changed.length - 1] ^= 1
      await assert.rejects(publish(COMMANDS.ANNOUNCE, changed), /timed out|timeout/i)
      assert.equal((await read()).value, null)
      assert.equal((await publish(COMMANDS.ANNOUNCE, value)).error, 0)
      const result = await read()
      const stored = find ? c.decode(messages.peer, result.value) : c.decode(messages.lookupRawReply, result.value).peers[0]
      assert.deepEqual(stored.publicKey, record.publicKey)
      assert.deepEqual(stored.relayAddresses[0].host, host)
      assert.equal(stored.relayAddresses[0].port, seed.port)
      ann.signature = Persistent.signUnannounce(target, token, id, ann, keys)
      assert.equal((await publish(COMMANDS.UNANNOUNCE, c.encode(messages.announce, ann))).error, 0)
      assert.equal((await read()).value, null)
    }
  })
