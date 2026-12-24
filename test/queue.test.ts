import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import type { QueuedMessage, QueueConfig } from '../dist/queue/index.js'
import { temporaryHome } from './temporary-home.ts'

const queueDir = path.join(temporaryHome(), '.quince', 'queue')
const { MessageQueue } = await import('../dist/queue/index.js')
const PUBKEY = 'b'.repeat(64)

function makeMsg(id = 'msg-1') {
  return {
    id,
    from: 'alice@quincemail.com',
    to: 'bob@quincemail.com',
    recipientPubkey: PUBKEY,
    mime: Buffer.from('From: alice\r\n\r\nHello').toString('base64'),
  }
}

let queue: InstanceType<typeof MessageQueue>

function reload(config: Partial<QueueConfig> = {}) {
  queue.destroy()
  queue = new MessageQueue(config)
}

beforeEach(t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100_000 })
  queue = new MessageQueue()
})

afterEach(() => queue.destroy())

describe('enqueue', () => {
  test('writes a JSON file to the queue directory', () => {
    queue.add(makeMsg())
    assert.deepEqual(fs.readdirSync(queueDir), ['msg-1.json'])
  })

  test('persists all fields', () => {
    const queued = queue.add(makeMsg())
    const onDisk = JSON.parse(fs.readFileSync(path.join(queueDir, 'msg-1.json'), 'utf8'))
    assert.deepEqual(onDisk, queued)
    assert.equal(onDisk.retryCount, 0)
  })

  test('nextRetryAt = createdAt + initialRetryDelayMs', () => {
    reload({ initialRetryDelayMs: 5000 })
    const queued = queue.add(makeMsg())
    assert.equal(queued.nextRetryAt, queued.createdAt + 5000)
  })

  test('multiple messages create separate files', () => {
    queue.add(makeMsg('msg-a'))
    queue.add(makeMsg('msg-b'))
    assert.deepEqual(fs.readdirSync(queueDir).sort(), ['msg-a.json', 'msg-b.json'])
  })
})

describe('loadFromDisk', () => {
  test('empty directory starts empty', () => {
    assert.equal(queue.size(), 0)
  })

  test('loads all enqueued messages', () => {
    queue.add(makeMsg('a'))
    queue.add(makeMsg('b'))
    reload()
    assert.deepEqual(queue.getAll().map(m => m.id).sort(), ['a', 'b'])
  })

  test('preserves previously enqueued message on restart', () => {
    const message = queue.add(makeMsg())
    reload()
    assert.deepEqual(queue.get('msg-1'), message)
  })

  test('ignores non-json files in queue directory', () => {
    fs.writeFileSync(path.join(queueDir, 'README.txt'), 'ignore me')
    queue.add(makeMsg())
    reload()
    assert.equal(queue.size(), 1)
  })
})

describe('remove', () => {
  test('removes the JSON file', () => {
    queue.add(makeMsg())
    queue.remove('msg-1')
    assert.equal(fs.existsSync(path.join(queueDir, 'msg-1.json')), false)
  })

  test('returns true when file existed', () => {
    queue.add(makeMsg())
    assert.equal(queue.remove('msg-1'), true)
  })

  test('returns false when file did not exist', () => {
    assert.equal(queue.remove('nonexistent'), false)
  })

  test('does not affect other messages', () => {
    queue.add(makeMsg('keep'))
    queue.add(makeMsg('remove'))
    queue.remove('remove')
    reload()
    assert.deepEqual(queue.getAll().map(m => m.id), ['keep'])
  })
})

describe('markRetry', () => {
  for (const [retry, delay] of [2000, 4000, 8000, 16000].entries()) {
    test(`retry #${retry + 1} has ${delay}ms exponential delay`, () => {
      queue.add(makeMsg())
      for (let i = 0; i <= retry; i++) queue.markRetry('msg-1')
      reload()
      const message = queue.get('msg-1')!
      assert.equal(message.retryCount, retry + 1)
      assert.equal(message.nextRetryAt, Date.now() + delay)
    })
  }

  test('delay is capped at maxRetryDelayMs', () => {
    reload({ maxRetryDelayMs: 5000 })
    queue.add(makeMsg())
    for (let i = 0; i < 10; i++) queue.markRetry('msg-1')
    assert.equal(queue.get('msg-1')!.nextRetryAt, Date.now() + 5000)
  })

  test('emits expired and deletes file after maxRetries', () => {
    reload({ maxRetries: 3 })
    const expired: string[] = []
    queue.on('message-expired', m => expired.push(m.id))
    queue.add(makeMsg())
    for (let i = 0; i < 3; i++) queue.markRetry('msg-1')
    assert.deepEqual(expired, ['msg-1'])
    assert.equal(queue.size(), 0)
    assert.equal(fs.existsSync(path.join(queueDir, 'msg-1.json')), false)
  })

  test('ignores a message that does not exist', () => {
    queue.markRetry('ghost')
    assert.equal(queue.size(), 0)
  })

  test('message survives retries below maxRetries threshold', () => {
    reload({ maxRetries: 5 })
    queue.add(makeMsg())
    queue.markRetry('msg-1')
    queue.markRetry('msg-1')
    reload()
    assert.equal(queue.get('msg-1')!.retryCount, 2)
  })
})

describe('getDueMessages', () => {
  test('returns messages where nextRetryAt <= now', t => {
    queue.add(makeMsg('due'))
    t.mock.timers.tick(1000)
    assert.deepEqual(queue.getDueMessages().map(m => m.id), ['due'])
  })

  test('excludes future messages', t => {
    queue.add(makeMsg('due'))
    t.mock.timers.tick(1000)
    queue.add(makeMsg('future'))
    assert.deepEqual(queue.getDueMessages().map(m => m.id), ['due'])
  })

  test('returns an empty array when no messages are due', () => {
    queue.add(makeMsg('future'))
    assert.deepEqual(queue.getDueMessages(), [])
  })

  test('orders due messages by nextRetryAt ascending', t => {
    for (const id of ['c', 'a', 'b']) {
      queue.add(makeMsg(id))
      t.mock.timers.tick(100)
    }
    t.mock.timers.tick(1000)
    reload()
    assert.deepEqual(queue.getDueMessages().map(m => m.id), ['c', 'a', 'b'])
  })
})

describe('delivery scheduling', () => {
  test('rearms a restored job for its original due time', t => {
    queue.add(makeMsg())
    t.mock.timers.tick(800)
    reload()
    const due: string[] = []
    queue.on('message-due', m => due.push(m.id))
    t.mock.timers.tick(199)
    assert.deepEqual(due, [])
    t.mock.timers.tick(1)
    assert.deepEqual(due, ['msg-1'])
  })

  test('dispatches an overdue job after transport startup', t => {
    queue.add(makeMsg())
    reload()
    t.mock.timers.tick(1500)
    const due: string[] = []
    queue.on('message-due', m => due.push(m.id))
    t.mock.timers.tick(1)
    assert.deepEqual(due, ['msg-1'])
  })

  for (const outcome of ['success', 'expiry', 'pending']) {
    test(`dispatches the next job when the first delivery state is ${outcome}`, t => {
      reload({ maxRetries: 1 })
      const due: string[] = []
      queue.on('message-due', (m: QueuedMessage) => {
        due.push(m.id)
        if (outcome === 'success') queue.remove(m.id)
        if (outcome === 'expiry') queue.markRetry(m.id)
      })
      queue.add(makeMsg('first'))
      t.mock.timers.tick(45)
      queue.add(makeMsg('second'))
      t.mock.timers.tick(955)
      assert.deepEqual(due, ['first'])
      t.mock.timers.tick(45)
      assert.deepEqual(due, ['first', 'second'])
    })
  }

  test('peer reconnects and timers cannot duplicate an in-flight delivery', t => {
    const due: string[] = []
    queue.on('message-due', m => due.push(m.id))
    queue.add(makeMsg())
    queue.triggerRetryForRecipient(PUBKEY)
    queue.triggerRetryForRecipient(PUBKEY)
    t.mock.timers.tick(1000)
    assert.deepEqual(due, ['msg-1'])
    assert.deepEqual(queue.getDueMessages(), [])
    queue.markRetry('msg-1')
    t.mock.timers.tick(1999)
    assert.deepEqual(due, ['msg-1'])
    t.mock.timers.tick(1)
    queue.triggerRetryForRecipient(PUBKEY)
    assert.deepEqual(due, ['msg-1', 'msg-1'])
  })

  test('shutdown prevents late delivery failures from restarting timers', t => {
    const due: string[] = []
    queue.on('message-due', m => due.push(m.id))
    queue.add(makeMsg())
    t.mock.timers.tick(1000)
    queue.destroy()
    queue.markRetry('msg-1')
    t.mock.timers.tick(2000)
    queue.triggerRetryForRecipient(PUBKEY)
    assert.deepEqual(due, ['msg-1'])
  })
})
