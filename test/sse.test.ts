import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import net from 'net'
import { EventBus } from '../dist/events/index.js'
import { SseManager } from '../dist/http/sse.js'
import { HttpServer } from '../dist/http/index.js'

// ---- Helpers ----

function makeContext(overrides: Record<string, unknown> = {}): any {
  return {
    identity: { publicKey: 'a'.repeat(64), secretKey: 'b'.repeat(128) },
    config: {},
    username: 'test',
    listMessages: () => [],
    getMessage: () => null,
    getMessageContent: () => null,
    deleteMessage: () => {},
    sendMessage: async () => ({ id: 'x', queued: false, messageId: '<x>' }),
    transport: { isPeerConnected: () => false, getPeerStatus: () => null, getConnectedPeers: () => new Map() } as any,
    transferManager: { getTransfers: () => [], on: () => {} } as any,
    getTransfers: () => [],
    readMediaFile: () => null,
    getIntroductions: () => [],
    acceptIntroduction: () => null,
    rejectIntroduction: () => null,
    signIntroduction: () => '',
    addPeerToConfig: () => ({ success: true }),
    listGateMessages: () => [],
    getGateMessage: () => null,
    getGateMessageContent: () => null,
    deleteGateMessage: () => {},
    updateGateMessageStatus: () => null,
    storeMessage: () => ({ id: 'x', from: '', subject: '', file: '' }) as any,
    addWhitelistRule: () => ({ id: 'x', type: 'address', value: '' }),
    listGateRules: () => [],
    addGateRule: () => ({ id: 'x', action: 'accept', conditions: {} }) as any,
    getGateRule: () => undefined,
    updateGateRule: () => null,
    removeGateRule: () => false,
    reorderGateRules: () => [],
    ...overrides
  }
}

async function startServer(bus: EventBus, port = 0): Promise<{ server: HttpServer; sseMgr: SseManager; port: number }> {
  const sseMgr = new SseManager(bus)
  const server = new HttpServer({ port, host: '127.0.0.1', context: makeContext(), sseManager: sseMgr })
  const actualPort = await server.start()
  return { server, sseMgr, port: actualPort }
}

// Connect via raw TCP, send HTTP request, collect chunks until done or timeout
function sseConnect(port: number, path = '/api/events', headers: Record<string, string> = {}): Promise<{ socket: net.Socket; chunks: string[] }> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ port, host: '127.0.0.1' })
    const chunks: string[] = []
    const extraHeaders = Object.entries(headers).map(([k, v]) => `${k}: ${v}`).join('\r\n')
    const req = `GET ${path} HTTP/1.1\r\nHost: localhost\r\n${extraHeaders ? extraHeaders + '\r\n' : ''}\r\n`
    socket.on('connect', () => {
      socket.write(req)
      resolve({ socket, chunks })
    })
    socket.on('data', (d) => chunks.push(d.toString()))
    socket.on('error', reject)
  })
}

// Read accumulated chunks, wait up to ms for predicate to pass
function waitFor(chunks: string[], predicate: (combined: string) => boolean, ms = 2000): Promise<string> {
  return new Promise((resolve, reject) => {
    const deadline = setTimeout(() => reject(new Error('timeout waiting for SSE data')), ms)
    const poll = setInterval(() => {
      const combined = chunks.join('')
      if (predicate(combined)) {
        clearTimeout(deadline)
        clearInterval(poll)
        resolve(combined)
      }
    }, 20)
  })
}

// ---- Tests ----

describe('SseManager — connection and headers', () => {
  let server: HttpServer
  let bus: EventBus
  let sseMgr: SseManager
  let port: number

  before(async () => {
    bus = new EventBus()
    ;({ server, sseMgr, port } = await startServer(bus))
  })

  after(async () => {
    await server.stop()
  })

  test('GET /api/events returns 200 with text/event-stream', async () => {
    const { socket, chunks } = await sseConnect(port)
    await waitFor(chunks, s => s.includes('text/event-stream'))
    assert.ok(chunks.join('').includes('HTTP/1.1 200 OK'))
    assert.ok(chunks.join('').includes('Content-Type: text/event-stream'))
    socket.destroy()
  })

  test('event is pushed to connected SSE client', async () => {
    const { socket, chunks } = await sseConnect(port)
    await waitFor(chunks, s => s.includes('text/event-stream'))

    bus.publish('test.event', { hello: 'world' })

    const body = await waitFor(chunks, s => s.includes('event: test.event'))
    assert.ok(body.includes('event: test.event'))
    assert.ok(body.includes('"hello":"world"'))
    socket.destroy()
  })

  test('event has id and data lines', async () => {
    const { socket, chunks } = await sseConnect(port)
    await waitFor(chunks, s => s.includes('text/event-stream'))

    bus.publish('demo', { x: 1 })

    const body = await waitFor(chunks, s => s.includes('event: demo'))
    assert.ok(body.match(/^id: \d+/m))
    assert.ok(body.includes('event: demo'))
    assert.ok(body.includes('data: '))
    socket.destroy()
  })

  test('multiple clients all receive the event', async () => {
    const c1 = await sseConnect(port)
    const c2 = await sseConnect(port)
    await waitFor(c1.chunks, s => s.includes('text/event-stream'))
    await waitFor(c2.chunks, s => s.includes('text/event-stream'))

    bus.publish('broadcast', { n: 42 })

    await waitFor(c1.chunks, s => s.includes('broadcast'))
    await waitFor(c2.chunks, s => s.includes('broadcast'))

    assert.ok(c1.chunks.join('').includes('broadcast'))
    assert.ok(c2.chunks.join('').includes('broadcast'))
    c1.socket.destroy()
    c2.socket.destroy()
  })
})

describe('SseManager — type filtering', () => {
  let server: HttpServer
  let bus: EventBus
  let port: number

  before(async () => {
    bus = new EventBus()
    ;({ server, port } = await startServer(bus))
  })

  after(async () => {
    await server.stop()
  })

  test('?types= filter passes matching events', async () => {
    const { socket, chunks } = await sseConnect(port, '/api/events?types=peer.connected')
    await waitFor(chunks, s => s.includes('text/event-stream'))

    bus.publish('peer.connected', { pubkey: 'abc' })

    const body = await waitFor(chunks, s => s.includes('peer.connected'))
    assert.ok(body.includes('peer.connected'))
    socket.destroy()
  })

  test('?types= filter blocks non-matching events', async () => {
    const { socket, chunks } = await sseConnect(port, '/api/events?types=peer.connected')
    await waitFor(chunks, s => s.includes('text/event-stream'))

    bus.publish('message.received', { id: 'x' })
    // Small delay to ensure no event arrives
    await new Promise(r => setTimeout(r, 100))
    assert.ok(!chunks.join('').includes('message.received'))

    bus.publish('peer.connected', { pubkey: 'xyz' })
    await waitFor(chunks, s => s.includes('peer.connected'))
    socket.destroy()
  })

  test('no ?types= receives all events', async () => {
    const { socket, chunks } = await sseConnect(port)
    await waitFor(chunks, s => s.includes('text/event-stream'))

    bus.publish('a.b', { one: 1 })
    bus.publish('c.d', { two: 2 })

    await waitFor(chunks, s => s.includes('c.d'))
    assert.ok(chunks.join('').includes('a.b'))
    assert.ok(chunks.join('').includes('c.d'))
    socket.destroy()
  })
})

describe('SseManager — Last-Event-Id reconnection', () => {
  let server: HttpServer
  let bus: EventBus
  let port: number

  before(async () => {
    bus = new EventBus()
    ;({ server, port } = await startServer(bus))
  })

  after(async () => {
    await server.stop()
  })

  test('reconnecting with Last-Event-Id replays missed events', async () => {
    // Publish events before client connects
    bus.publish('history.a', { n: 1 })  // id: 0
    bus.publish('history.b', { n: 2 })  // id: 1
    bus.publish('history.c', { n: 3 })  // id: 2

    // Connect asking for events after id 0
    const { socket, chunks } = await sseConnect(port, '/api/events', { 'Last-Event-Id': '0' })
    const body = await waitFor(chunks, s => s.includes('history.c'))

    assert.ok(body.includes('history.b'), 'should replay history.b')
    assert.ok(body.includes('history.c'), 'should replay history.c')
    assert.ok(!body.split('data:').slice(1).some((s: string) => s.includes('history.a')), 'should not replay history.a')
    socket.destroy()
  })
})

describe('SseManager — clientCount and closeAll', () => {
  let server: HttpServer
  let sseMgr: SseManager
  let bus: EventBus
  let port: number

  before(async () => {
    bus = new EventBus()
    ;({ server, sseMgr, port } = await startServer(bus))
  })

  after(async () => {
    await server.stop()
  })

  test('clientCount reflects connected clients', async () => {
    assert.equal(sseMgr.clientCount, 0)
    const c1 = await sseConnect(port)
    await waitFor(c1.chunks, s => s.includes('text/event-stream'))
    await new Promise(r => setTimeout(r, 50))
    assert.equal(sseMgr.clientCount, 1)

    const c2 = await sseConnect(port)
    await waitFor(c2.chunks, s => s.includes('text/event-stream'))
    await new Promise(r => setTimeout(r, 50))
    assert.equal(sseMgr.clientCount, 2)

    c1.socket.destroy()
    await new Promise(r => setTimeout(r, 50))
    assert.equal(sseMgr.clientCount, 1)

    c2.socket.destroy()
    await new Promise(r => setTimeout(r, 50))
    assert.equal(sseMgr.clientCount, 0)
  })
})
