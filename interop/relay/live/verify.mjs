import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import test from 'node:test'

function launch(t, ...args) {
  const child = spawn(process.argv[2], args, { timeout: 8000, stdio: ['ignore', 'pipe', 'inherit'] })
  t.after(() => child.kill())
  const output = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  const status = once(child, 'close').then(([code, signal]) => code ?? signal)
  return { status, output }
}

async function setup(t, mismatch = false) {
  const relay = launch(t)
  const { value } = await relay.output.next()
  assert.match(value, /^\d+ \d+$/)
  const [a, b] = value.split(' ')
  assert.notEqual(a, b)
  const receiver = launch(t, 'receive', a)
  const sender = launch(t, 'send', b, ...(mismatch ? ['mismatch'] : []))
  return { relay, sender, receiver }
}

test('two Blood peers exchange authenticated records over a separate blind relay', async t => {
  const { relay, sender, receiver } = await setup(t)
  const codes = await Promise.all([relay.status, sender.status, receiver.status])
  assert.deepEqual(codes, [0, 0, 0])
  for (const peer of [sender, receiver]) assert.equal((await peer.output.next()).value, 'verified 65537')
  const [up, down, packets] = (await relay.output.next()).value.split(' ').map(Number)
  assert.ok(up > 65537 && down > 65537 && packets > 100)
})

test('different pairing tokens terminate the relay before data forwarding', async t => {
  const { relay } = await setup(t, true)
  assert.equal(await relay.status, 11)
  assert.equal((await relay.output.next()).done, true)
})
