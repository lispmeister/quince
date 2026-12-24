// Run against the two disposable accounts started by run-tests.sh.
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

const [, , check, senderPort, recipientPort, recipient] = process.argv
const send = `http://127.0.0.1:${senderPort}/api/send`
const inbox = `http://127.0.0.1:${recipientPort}/api/inbox`
const signal = AbortSignal.timeout(15_000)

async function roundtrip(subject, inReplyTo) {
  const response = await fetch(send, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to: `bob@${recipient}.quincemail.com`, subject, body: 'Test', inReplyTo }),
    signal
  })
  assert.ok(response.ok)
  const { id, messageId } = await response.json()
  assert.match(id, /^[a-f0-9]{32}$/)
  assert.equal(messageId, `<${id}@quincemail.com>`)

  // Wait for this specific .eml. Mail can arrive out of order.
  for (;;) {
    const raw = await fetch(`${inbox}/${id}/raw`, { signal })
    const mime = await raw.text()
    if (raw.status === 404) {
      await delay(100, undefined, { signal })
      continue
    }
    assert.ok(raw.ok)
    const lines = mime.split(/\r?\n/)
    const end = lines.indexOf('')
    assert.ok(end > 0)
    const ids = lines.slice(0, end).filter(line => /^Message-ID:/i.test(line))
    assert.deepEqual(ids.map(line => line.slice('Message-ID:'.length).trim()), [messageId])
    return { id, messageId }
  }
}

if (check === 'message-id') {
  await roundtrip('MsgID Test')
} else {
  assert.equal(check, 'reply')
  const parent = await roundtrip('Thread Parent')
  const reply = await roundtrip('Thread Reply', parent.messageId)
  assert.notEqual(reply.id, parent.id)
  const response = await fetch(`${inbox}?in-reply-to=${encodeURIComponent(parent.messageId)}`, { signal })
  assert.ok(response.ok)
  const { messages, total } = await response.json()
  assert.equal(total, 1)
  assert.ok(Array.isArray(messages))
  assert.equal(messages.length, 1)
  assert.equal(messages[0].id, reply.id)
  assert.equal(messages[0].messageId, reply.messageId)
  assert.equal(messages[0].inReplyTo, parent.messageId)
  assert.equal(messages[0].subject, 'Thread Reply')
}
