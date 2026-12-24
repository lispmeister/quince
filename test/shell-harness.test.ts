import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { once } from 'node:events'
import fs from 'node:fs'
import { createServer } from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)

test('harness cleanup stops its children, ignores stale PID files and leaves other listeners alone', async t => {
  const unrelated = createServer((_, res) => res.end('still serving')).listen(0, '127.0.0.1')
  t.after(() => unrelated.close())
  await once(unrelated, 'listening')
  const { port } = unrelated.address()
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'quince-harness-'))
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }))

  const { stdout } = await run('bash', ['-c', `
    source test/run-tests.sh
    setup_test_env
    [ "$SMTP_PORT,$POP3_PORT,$HTTP_PORT" = 0,0,0 ]
    ALICE_PORT=$1
    echo "$2" > "$ALICE_HOME/daemon.pid"
    LOOPBACK="$TEST_DIR/child.mjs"
    echo 'setInterval(() => {}, 1000)' > "$LOOPBACK"
    start_daemon "$ALICE_HOME"
    echo "$!" > "$3/child.pid"
  `, 'test', String(port), String(process.pid), tmp], { env: { ...process.env, TMPDIR: tmp }, timeout: 5000 })
  assert.match(stdout, /quince-testrun\./)
  assert.deepEqual(fs.readdirSync(tmp), ['child.pid'])
  const pid = Number(fs.readFileSync(path.join(tmp, 'child.pid'), 'utf8'))
  assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' })
  assert.equal(await (await fetch(`http://127.0.0.1:${port}/`)).text(), 'still serving')
})

test('harness rejects unrelated mail, incorrect counts, wrong parents and other replies', async t => {
  const parent = { id: 'a'.repeat(32), messageId: `<${'a'.repeat(32)}@quincemail.com>` }
  const reply = {
    id: 'b'.repeat(32), messageId: `<${'b'.repeat(32)}@quincemail.com>`,
    subject: 'Thread Reply', inReplyTo: parent.messageId
  }
  let parentHeader = parent.messageId
  let result = { total: 1, messages: [reply] }
  const server = createServer(async (req, res) => {
    if (req.url === '/api/send') {
      let body = ''
      for await (const chunk of req) body += chunk
      res.end(JSON.stringify(JSON.parse(body).inReplyTo === parent.messageId ? reply : parent))
    } else if (req.url === `/api/inbox/${parent.id}/raw`) {
      res.end(`Message-ID: ${parentHeader}\r\n\r\nMessage-ID: ${parent.messageId}`)
    } else if (req.url === `/api/inbox/${reply.id}/raw`) {
      res.end(`Message-ID: ${reply.messageId}\r\n\r\nTest`)
    } else if (req.url === `/api/inbox?in-reply-to=${encodeURIComponent(parent.messageId)}`) {
      res.end(JSON.stringify(result))
    } else {
      res.writeHead(400).end()
    }
  }).listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const { port } = server.address()
  const check = (mode: string) => run('bash', ['-c', `
    source test/run-tests.sh
    ALICE_HTTP_PORT=$1 BOB_HTTP_PORT=$1 BOB_PUBKEY=bob
    check_mail "$2" "mail check"
  `, 'test', String(port), mode])
  await check('message-id')
  await check('reply')
  parentHeader = reply.messageId
  await assert.rejects(check('message-id'), { code: 1 })
  parentHeader = parent.messageId
  for (const invalid of [
    { total: 2, messages: [reply] },
    { total: 1, messages: [reply, reply] },
    { total: 1, messages: [{ ...reply, inReplyTo: reply.messageId }] },
    { total: 1, messages: [{ ...reply, ...parent }] }
  ]) {
    result = invalid
    await assert.rejects(check('reply'), { code: 1 })
  }
})
