import { EventEmitter } from 'events'

export interface QuinceEvent {
  id: string
  type: string
  timestamp: number
  data: Record<string, unknown>
}

const RING_SIZE = 256

export class EventBus extends EventEmitter {
  private ring: QuinceEvent[] = new Array(RING_SIZE)
  private head = 0   // next write position (mod RING_SIZE)
  private count = 0  // total events published (also next ID)

  publish(type: string, data: Record<string, unknown>): void {
    const event: QuinceEvent = {
      id: String(this.count),
      type,
      timestamp: Date.now(),
      data
    }
    this.ring[this.head] = event
    this.head = (this.head + 1) % RING_SIZE
    this.count++
    this.emit('event', event)
  }

  // Returns all events published after the given numeric string ID.
  // Returns [] if lastId is unknown or too old (outside the ring buffer window).
  replaySince(lastId: string): QuinceEvent[] {
    const last = parseInt(lastId, 10)
    if (isNaN(last)) return []

    const oldest = this.count - RING_SIZE
    const from = Math.max(last + 1, oldest < 0 ? 0 : oldest)
    if (from >= this.count) return []

    const result: QuinceEvent[] = []
    for (let i = from; i < this.count; i++) {
      const slot = i % RING_SIZE
      const evt = this.ring[slot]
      if (evt) result.push(evt)
    }
    return result
  }
}
