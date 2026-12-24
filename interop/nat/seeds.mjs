// Run only inside verify.py's disposable network namespace.
import HyperDHT from 'hyperdht'

const host = '192.0.2.1'
const nodes = [41101, 41102].map(port => HyperDHT.bootstrapper(port, host, { host, bootstrap: [], nodes: [] }))
await Promise.all(nodes.map(node => node.fullyBootstrapped()))
if (nodes.some(node => node.bootstrapNodes.length || node.address().host !== host)) throw Error('unexpected network')
console.log('ready')
