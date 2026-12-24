// Use HyperDHT's private test network for both mail and file discovery.
// Configure the bootstrap before importing either Hyperswarm instance.
import { writeFileSync } from 'node:fs'

if (process.argv[2] === 'seed') {
  const { default: createTestnet } = await import('hyperdht/testnet.js')
  const network = await createTestnet(3, { port: [0, 0] })
  process.once('SIGTERM', () => network.destroy())
  writeFileSync(process.argv[3], String(network.bootstrap[0].port))
} else {
  const port = Number(process.env.QUINCE_TEST_SEED)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Missing local seed')
  globalThis.Pear = { config: { dht: { bootstrap: [{ host: '127.0.0.1', port }] } } }
  await import('../dist/index.js')
}
