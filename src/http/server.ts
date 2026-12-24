import net from 'net'
import { parseRequestHead, formatResponse, errorResponse, type HttpRequest } from './parser.js'
import { Router } from './router.js'
import type { HttpContext } from './handlers.js'
import type { SseManager } from './sse.js'
import {
  handleListInbox,
  handleGetMessage,
  handleGetMessageRaw,
  handleDeleteMessage,
  handleSend,
  handleListPeers,
  handlePeerStatus,
  handleSetStatus,
  handleIdentity,
  handleTransfers,
  handleMedia,
  handleListIntroductions,
  handleAcceptIntroduction,
  handleRejectIntroduction,
  handleSendIntroduction,
  handleAddPeer,
  handleListGateMessages,
  handleGetGateMessage,
  handleGetGateRawMessage,
  handleDeleteGateMessage,
  handleAcceptGateMessage,
  handleRejectGateMessage,
  handleListGateRules,
  handleAddGateRule,
  handleUpdateGateRule,
  handleDeleteGateRule,
  handleReorderGateRules
} from './handlers.js'

export interface HttpServerConfig {
  port: number
  host?: string
  context: HttpContext
  sseManager?: SseManager
}

export class HttpServer {
  private server: ReturnType<typeof net.createServer> | null = null
  private config: HttpServerConfig
  private router: Router

  constructor(config: HttpServerConfig) {
    this.config = config
    this.router = new Router()
    this.setupRoutes()
  }

  private setupRoutes(): void {
    const ctx = this.config.context

    // Wrap handlers to inject context
    const wrap = (handler: (req: any, params: any, ctx: HttpContext) => any) => {
      return (req: any, params: any) => handler(req, params, ctx)
    }

    this.router.add('GET', '/api/inbox', wrap(handleListInbox))
    this.router.add('GET', '/api/inbox/:id', wrap(handleGetMessage))
    this.router.add('GET', '/api/inbox/:id/raw', wrap(handleGetMessageRaw))
    this.router.add('DELETE', '/api/inbox/:id', wrap(handleDeleteMessage))
    this.router.add('POST', '/api/send', wrap(handleSend))
    this.router.add('GET', '/api/peers', wrap(handleListPeers))
    this.router.add('POST', '/api/peers', wrap(handleAddPeer))
    this.router.add('GET', '/api/peers/:pubkey/status', wrap(handlePeerStatus))
    this.router.add('POST', '/api/peers/:pubkey/introduce', wrap(handleSendIntroduction))
    this.router.add('POST', '/api/status', wrap(handleSetStatus))
    this.router.add('GET', '/api/identity', wrap(handleIdentity))
    this.router.add('GET', '/api/transfers', wrap(handleTransfers))
    this.router.add('GET', '/api/introductions', wrap(handleListIntroductions))
    this.router.add('POST', '/api/introductions/:pubkey/accept', wrap(handleAcceptIntroduction))
    this.router.add('DELETE', '/api/introductions/:pubkey', wrap(handleRejectIntroduction))
    this.router.add('GET', '/media/*', wrap(handleMedia))
    this.router.add('GET', '/api/gate/rules', wrap(handleListGateRules))
    this.router.add('POST', '/api/gate/rules/reorder', wrap(handleReorderGateRules))
    this.router.add('POST', '/api/gate/rules', wrap(handleAddGateRule))
    this.router.add('PUT', '/api/gate/rules/:id', wrap(handleUpdateGateRule))
    this.router.add('DELETE', '/api/gate/rules/:id', wrap(handleDeleteGateRule))
    this.router.add('GET', '/api/gate', wrap(handleListGateMessages))
    this.router.add('GET', '/api/gate/:id', wrap(handleGetGateMessage))
    this.router.add('GET', '/api/gate/:id/raw', wrap(handleGetGateRawMessage))
    this.router.add('DELETE', '/api/gate/:id', wrap(handleDeleteGateMessage))
    this.router.add('POST', '/api/gate/:id/accept', wrap(handleAcceptGateMessage))
    this.router.add('POST', '/api/gate/:id/reject', wrap(handleRejectGateMessage))
  }

  start(): Promise<number> {
    return new Promise((resolve, reject) => {
      this.server = net.createServer()

      this.server.on('connection', (socket: any) => {
        this.handleConnection(socket)
      })

      this.server.on('error', (err: Error) => {
        reject(err)
      })

      this.server.listen(this.config.port, this.config.host ?? '127.0.0.1', () => {
        const addr = this.server!.address()
        const port = (addr && typeof addr === 'object') ? addr.port : this.config.port
        console.log(`HTTP API listening on port ${port}`)
        resolve(port)
      })
    })
  }

  stop(): Promise<void> {
    return new Promise((resolve) => {
      this.config.sseManager?.closeAll()
      if (this.server) {
        this.server.close(() => {
          this.server = null
          resolve()
        })
      } else {
        resolve()
      }
    })
  }

  private handleConnection(socket: any): void {
    let head = Buffer.alloc(0)
    let req: HttpRequest | null = null
    let contentLength = 0
    const body: Buffer[] = []
    let received = 0

    const onData = async (chunk: Buffer) => {
      if (!req) {
        head = Buffer.concat([head, chunk])
        const headEnd = head.indexOf('\r\n\r\n')
        if (headEnd < 0) return
        req = parseRequestHead(head.toString('utf8', 0, headEnd))
        const length = req?.headers['content-length'] ?? '0'
        contentLength = Number(length)
        if (!req || !/^\d+$/.test(length) || !Number.isSafeInteger(contentLength)) {
          socket.off('data', onData)
          socket.write(formatResponse(errorResponse(400, 'Bad Request')))
          socket.end()
          return
        }
        chunk = head.subarray(headEnd + 4)
      }

      // Content-Length counts bytes. A UTF-8 character may span socket reads.
      const part = chunk.subarray(0, contentLength - received)
      body.push(part)
      received += part.length
      if (received < contentLength) return
      socket.off('data', onData)
      req.body = Buffer.concat(body, received).toString('utf8')

      // SSE streaming route — hand socket to SseManager, do not end it
      if (req.method === 'GET' && req.path === '/api/events' && this.config.sseManager) {
        this.config.sseManager.handleConnection(socket, req)
        return
      }

      // Route and handle
      const match = this.router.match(req.method, req.path)

      let response
      if (!match) {
        response = errorResponse(404, 'Not found')
      } else {
        try {
          response = await match.handler(req, match.params)
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err)
          console.error(`HTTP handler error: ${msg}`)
          response = errorResponse(500, 'Internal server error')
        }
      }

      socket.write(formatResponse(response))
      socket.end()
    }

    socket.on('data', onData)

    socket.on('error', (err: Error) => {
      // Silently handle — broken connections are normal
    })
  }
}
