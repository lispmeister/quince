import type net from 'net'
import type { HttpRequest } from './parser.js'
import { EventBus, type QuinceEvent } from '../events/index.js'

interface SseClient {
  socket: net.Socket
  types: Set<string> | null  // null = all types
  droppedCount: number
  paused: boolean
  unsubscribe: () => void
}

function formatSseEvent(evt: QuinceEvent): string {
  return `id: ${evt.id}\nevent: ${evt.type}\ndata: ${JSON.stringify(evt.data)}\n\n`
}

export class SseManager {
  private clients: Set<SseClient> = new Set()
  private bus: EventBus

  constructor(bus: EventBus) {
    this.bus = bus
  }

  handleConnection(socket: net.Socket, req: HttpRequest): void {
    // Parse optional type filter: ?types=message.received,peer.connected
    const typesParam = req.query?.['types']
    const types = typesParam
      ? new Set(typesParam.split(',').map((t: string) => t.trim()).filter(Boolean))
      : null

    // Write SSE response headers
    socket.write(
      'HTTP/1.1 200 OK\r\n' +
      'Content-Type: text/event-stream\r\n' +
      'Cache-Control: no-cache\r\n' +
      'Connection: keep-alive\r\n' +
      '\r\n'
    )

    const client: SseClient = {
      socket,
      types,
      droppedCount: 0,
      paused: false,
      unsubscribe: () => {}
    }

    // Replay missed events if Last-Event-Id is present
    const lastId = req.headers['last-event-id']
    if (lastId) {
      const missed = this.bus.replaySince(lastId)
      for (const evt of missed) {
        if (this.matchesFilter(evt, types)) {
          socket.write(formatSseEvent(evt))
        }
      }
    }

    // Subscribe to new events
    const listener = (evt: QuinceEvent) => {
      if (!this.matchesFilter(evt, types)) return

      if (client.paused) {
        client.droppedCount++
        return
      }

      const frame = formatSseEvent(evt)
      const ok = socket.write(frame)
      if (!ok) {
        client.paused = true
      }
    }

    this.bus.on('event', listener)

    client.unsubscribe = () => {
      this.bus.off('event', listener)
      this.clients.delete(client)
    }

    this.clients.add(client)

    // Resume on drain — send a reconnect-hint if events were dropped
    socket.on('drain', () => {
      if (!client.paused) return
      client.paused = false
      if (client.droppedCount > 0) {
        const hint = `id: -\nevent: reconnect-hint\ndata: ${JSON.stringify({ dropped: client.droppedCount })}\n\n`
        socket.write(hint)
        client.droppedCount = 0
      }
    })

    socket.on('close', () => client.unsubscribe())
    socket.on('error', () => client.unsubscribe())
  }

  closeAll(): void {
    for (const client of this.clients) {
      client.unsubscribe()
      client.socket.end()
    }
    this.clients.clear()
  }

  get clientCount(): number {
    return this.clients.size
  }

  private matchesFilter(evt: QuinceEvent, types: Set<string> | null): boolean {
    return types === null || types.has(evt.type)
  }
}
