import { test } from 'node:test'
import { EventEmitter, once } from 'node:events'
import assert from 'node:assert/strict'
import { HttpServer } from '../dist/http/server.js'

function connection() {
  const delivered: string[] = []
  const server = new HttpServer({
    port: 0,
    context: {
      sendMessage: async (_to: string, _subject: string, body: string) => {
        delivered.push(body)
        return { id: 'm', messageId: '<m>', queued: false }
      }
    }
  })
  // Real TCP may coalesce writes, so inject chunks at the socket event boundary.
  const socket = Object.assign(new EventEmitter(), {
    response: '',
    write(data: string) { this.response += data },
    end() { this.emit('end') }
  })
  server.handleConnection(socket)
  return { socket, delivered }
}

test('POST /api/send decodes split UTF-8 once and consumes exactly Content-Length bytes', async () => {
  const { socket, delivered } = connection()
  const ended = once(socket, 'end')
  const message = 'café 🍐'
  const body = Buffer.from(JSON.stringify({ to: 'bob', body: message }))
  socket.emit('data', Buffer.from(`POST /api/send HTTP/1.1\r\nContent-Length: ${body.length}\r\n\r`))
  socket.emit('data', Buffer.from('\n'))
  for (const byte of body.subarray(0, -1)) socket.emit('data', Buffer.from([byte]))
  assert.deepEqual(delivered, [])
  socket.emit('data', Buffer.concat([body.subarray(-1), Buffer.from('extra')]))
  socket.emit('data', Buffer.from('more'))
  await ended
  assert.match(socket.response, /^HTTP\/1.1 200/)
  assert.deepEqual(delivered, [message])
})

test('rejects invalid Content-Length before dispatch', () => {
  for (const length of ['-1', '1x', '1.2', '9007199254740992']) {
    const { socket, delivered } = connection()
    socket.emit('data', Buffer.from(`POST /api/send HTTP/1.1\r\nContent-Length: ${length}\r\n\r\n{}`))
    assert.match(socket.response, /^HTTP\/1.1 400/)
    assert.deepEqual(delivered, [])
  }
})
