import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { EventBus } from '../dist/events/index.js'

describe('EventBus — publish and emit', () => {
  test('publish emits an event on the "event" channel', () => {
    const bus = new EventBus()
    let received: unknown = null
    bus.on('event', (evt) => { received = evt })
    bus.publish('test.event', { value: 42 })
    assert.ok(received !== null)
    const evt = received as any
    assert.equal(evt.type, 'test.event')
    assert.equal(evt.data.value, 42)
    assert.equal(typeof evt.timestamp, 'number')
  })

  test('event IDs are monotonically increasing strings', () => {
    const bus = new EventBus()
    const ids: string[] = []
    bus.on('event', (evt) => ids.push(evt.id))
    bus.publish('a', {})
    bus.publish('b', {})
    bus.publish('c', {})
    assert.deepEqual(ids, ['0', '1', '2'])
  })

  test('publish is fire-and-forget — no return value needed', () => {
    const bus = new EventBus()
    assert.doesNotThrow(() => bus.publish('x', {}))
  })
})

describe('EventBus — replaySince', () => {
  test('returns events published after the given ID', () => {
    const bus = new EventBus()
    bus.publish('a', { n: 0 })
    bus.publish('b', { n: 1 })
    bus.publish('c', { n: 2 })
    const replayed = bus.replaySince('0')
    assert.equal(replayed.length, 2)
    assert.equal(replayed[0].type, 'b')
    assert.equal(replayed[1].type, 'c')
  })

  test('replaySince returns all events when lastId is before first', () => {
    const bus = new EventBus()
    bus.publish('a', {})
    bus.publish('b', {})
    const replayed = bus.replaySince('-1')
    assert.equal(replayed.length, 2)
  })

  test('replaySince returns [] when caught up', () => {
    const bus = new EventBus()
    bus.publish('a', {})
    bus.publish('b', {})
    const replayed = bus.replaySince('1')
    assert.deepEqual(replayed, [])
  })

  test('replaySince returns [] for NaN lastId', () => {
    const bus = new EventBus()
    bus.publish('a', {})
    assert.deepEqual(bus.replaySince('not-a-number'), [])
  })

  test('replaySince returns [] when no events published', () => {
    const bus = new EventBus()
    assert.deepEqual(bus.replaySince('0'), [])
  })
})

describe('EventBus — ring buffer wrap', () => {
  test('ring buffer holds up to 256 events', () => {
    const bus = new EventBus()
    for (let i = 0; i < 256; i++) bus.publish('x', { i })
    // all 256 should be replayable from before the first
    const replayed = bus.replaySince('-1')
    assert.equal(replayed.length, 256)
    assert.equal(replayed[0].id, '0')
    assert.equal(replayed[255].id, '255')
  })

  test('oldest events fall off after 256', () => {
    const bus = new EventBus()
    for (let i = 0; i < 260; i++) bus.publish('x', { i })
    // events 0-3 are gone; 4-259 remain
    const replayed = bus.replaySince('-1')
    assert.equal(replayed.length, 256)
    assert.equal(replayed[0].id, '4')
    assert.equal(replayed[255].id, '259')
  })

  test('replaySince old evicted ID returns only surviving events', () => {
    const bus = new EventBus()
    for (let i = 0; i < 260; i++) bus.publish('x', { i })
    // ask for events after ID 1 (which is evicted); should get from oldest surviving
    const replayed = bus.replaySince('1')
    assert.ok(replayed.length > 0)
    assert.equal(replayed[0].id, '4')
  })
})
