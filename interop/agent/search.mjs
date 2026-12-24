import assert from 'node:assert/strict'
import { mkdtemp, readFile, realpath, rename, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { verifyMessage } from '../../src/crypto.ts'

// The shared loopback harness in verify.mjs starts real native agents and
// encrypted peer sessions. Keep delivery manual to inspect the pending file.
export async function reviewThread (t, { run, serve, start, host }) {
  const tmp = await mkdtemp(join(await realpath(tmpdir()), 'quince-review-'))
  async function account (name) {
    const root = join(tmp, name)
    const key = run(root, 'init')
    const token = run(root, 'token')
    const service = await serve(t, root, token)
    return { root, key, token, service }
  }
  async function flush (sender, recipient) {
    const server = await start(t, recipient.root, 'receive', host, '0')
    run(sender.root, 'flush', recipient.key, host, server.line)
    assert.deepEqual(await server.exit, [0, null])
  }
  async function deliver (sender, recipient, mail) {
    const result = await sender.service.request('send', 202, 'POST', { to: recipient.key, ...mail })
    assert.equal(result.queued, true)
    const raw = (await readFile(join(sender.root, 'queue', result.id + '.msg'))).subarray(80).toString()
    await flush(sender, recipient)
    const path = 'inbox/' + result.id
    assert.equal(await recipient.service.request(path + '/raw'), raw)
    const detail = await recipient.service.request(path)
    assert.equal(detail.body, raw)
    assert(verifyMessage(raw, sender.key).valid)
    assert.equal(detail.messageId, result.messageId)
    assert.equal(detail.senderPubkey, sender.key)
    assert.equal(detail.signatureValid, true)
    assert(Number.isSafeInteger(detail.receivedAt) && detail.receivedAt > 0)
    return detail
  }
  async function page (recipient, filters, total) {
    const query = new URLSearchParams(filters).toString()
    const result = await recipient.service.request('inbox?' + query)
    assert.equal(result.total, total, query)
    assert.deepEqual(JSON.parse(run(recipient.root, 'search', query)), result)
    return result.messages
  }

  const a = await account('alice')
  const b = await account('bob')
  t.after(async () => {
    // Bob restarts below, after this cleanup hook was registered. Stop
    // the current processes before they can recreate account directories.
    await Promise.all([a.service.stop(), b.service.stop()])
    await rm(tmp, { recursive: true, force: true })
  })
  run(a.root, 'allow', b.key)
  run(b.root, 'allow', a.key)
  for (const [extra, expected] of [
    [{ unknown: 'discarded' }, 400], [{ messageType: 'request\r\nSubject: evil' }, 422],
    [{ contentType: 'text/html\r\nX-Injected: yes' }, 422], [{ inReplyTo: 'invalid' }, 422],
    [{ references: ['<ok@example.com>', '<invalid>'] }, 422], [{ contentType: 'multipart/mixed' }, 422]
  ]) {
    await a.service.request('send', expected, 'POST', { to: b.key, body: 'invalid headers', ...extra })
  }
  assert.equal(run(a.root, 'queue'), '')
  for (const query of ['typo=value', 'q=bad%GG', 'q=%FF', 'offset=-1', 'limit=one', 'type=x&type=y', 'after=1x']) {
    await b.service.request('inbox?' + query, 400)
  }
  const linkName = 'review.pdf'
  await writeFile(join(a.root, 'media', linkName), 'independent file stream')
  const contents = '<p>Please review https://github.com/org/repo/pull/42 — focus on auth changes.</p>'
  const secret = Buffer.from('hidden-attachment-content').toString('base64')
  const first = await deliver(a, b, {
    subject: 'Review PR #42 · Café', body: contents, contentType: 'text/html; charset=utf-8',
    messageType: 'review-request', files: [linkName],
    attachments: [{ name: 'review.txt', base64: secret }]
  })
  assert.equal(first.contentType, 'text/html; charset=utf-8')
  assert.equal(first.text, contents)
  assert.equal(first.messageType, 'review-request')
  assert(first.headers.some(h => h.name === 'X-Quince-Message-Type' && h.value === first.messageType))
  assert.equal(first.attachments[0].name, 'review.txt')
  assert.equal(first.transfers[0].state, 'pending')
  assert.equal((await page(b, { type: 'review-request' }, 1))[0].id, first.id)
  assert.equal((await page(b, { thread: first.messageId }, 1))[0].id, first.id)
  await page(b, {
    from: a.key.slice(0, 12).toUpperCase(), subject: 'pr #42 · CAFÉ', q: 'auth changes',
    type: 'review-request', thread: first.messageId, after: first.receivedAt - 1
  }, 1)
  for (const bad of [
    { from: b.key }, { subject: 'irrelevant' }, { q: 'missing' }, { type: 'review-response' },
    { thread: '<different@example.com>' }, { 'in-reply-to': first.messageId }, { after: first.receivedAt },
    { q: 'hidden-attachment-content' }, { q: secret }, { q: linkName }
  ]) await page(b, bad, 0)
  const source = await start(t, a.root, 'receive', host, '0')
  run(b.root, 'fetch', first.transfers[0].id, host, source.line)
  assert.deepEqual(await source.exit, [0, null])
  const ready = (await page(b, { type: 'review-request' }, 1))[0]
  assert.equal(ready.transfers[0].state, 'complete')
  assert.equal(ready.transfers[0].verified, ready.transfers[0].total)
  assert.equal(await b.service.request('inbox/' + first.id + '/raw'), first.body)
  await rename(join(a.root, 'sent', first.id + '.msg'), join(a.root, 'queue', first.id + '.msg'))
  await flush(a, b)
  assert.equal((await page(b, {}, 1))[0].receivedAt, first.receivedAt)

  const reply = await deliver(b, a, {
    subject: 'Re: Review PR #42', messageType: 'review-response', contentType: 'application/json',
    body: '{"review":"Race in token refresh"}', inReplyTo: first.messageId
  })
  assert.equal(reply.messageType, 'review-response')
  assert.equal(reply.inReplyTo, first.messageId)
  assert.deepEqual(reply.references, [first.messageId])
  assert.equal(reply.contentType, 'application/json')
  assert.equal(JSON.parse(reply.text).review, 'Race in token refresh')
  await page(a, { thread: first.messageId, 'in-reply-to': first.messageId, q: 'REFRESH', from: 'user@' }, 1)
  const followup = await deliver(a, b, {
    subject: 'Second pass', messageType: 'review-request', inReplyTo: reply.messageId,
    body: 'long phrase ' + 'x'.repeat(1024) + ' searchable tail'
  })
  assert.deepEqual(followup.references, [first.messageId, reply.messageId])
  assert(followup.body.includes('Content-Transfer-Encoding: base64'))
  assert(followup.text.includes('searchable tail'))
  await page(b, { thread: first.messageId, q: 'searchable tail' }, 1)
  const other = await deliver(a, b, { subject: 'Unrelated', body: 'ordinary' })
  const thread = { type: 'review-request', thread: first.messageId }
  assert.deepEqual((await page(b, thread, 2)).map(m => m.id), [followup.id, first.id])
  assert.equal((await page(b, { ...thread, offset: 1, limit: 1 }, 2))[0].id, first.id)
  assert.deepEqual(await page(b, { ...thread, limit: 0 }, 2), [])

  const dir = join(b.root, 'index')
  const index = join(dir, first.id + '.idx')
  assert.equal((await stat(index)).mode & 0o777, 0o600)
  await writeFile(index, 'corrupt')
  await page(b, { q: 'auth changes' }, 1)
  assert((await stat(index)).size > 7)
  // Refuse to follow a damaged cache path. Mail is still queryable from
  // its source, and no unrelated file can be replaced during a rebuild.
  const unrelated = join(tmp, 'unrelated')
  await writeFile(unrelated, 'untouched', { mode: 0o600 })
  await rm(index)
  await symlink(unrelated, index)
  await page(b, { q: 'auth changes' }, 1)
  assert.equal(await readFile(unrelated, 'utf8'), 'untouched')
  await b.service.stop()
  await rm(dir, { recursive: true })
  b.service = await serve(t, b.root, b.token)
  await page(b, thread, 2)
  assert.equal((await stat(dir)).mode & 0o777, 0o700)
  assert.equal(run(b.root, 'reindex'), 'Indexed 3 messages.')
  assert.equal(await b.service.request('inbox/' + first.id + '/raw'), first.body)

  // A Q1 receipt has a generation and sender but no timestamp or
  // verification flag. Never substitute file mtime or the current clock.
  const path = join(b.root, 'inbox', other.id + '.msg')
  const record = await readFile(path)
  await writeFile(path, Buffer.concat([Buffer.from('Q1'), record.subarray(2, 34), record.subarray(43)]))
  const old = await b.service.request('inbox/' + other.id)
  assert.equal(old.receivedAt, null)
  assert.equal(old.signatureValid, null)
  assert.equal(old.senderPubkey, a.key)
  assert.equal(old.body, other.body)
  await page(b, { after: 0 }, 2)
  assert.equal((await page(b, {}, 3)).at(-1).id, other.id)
  await b.service.request('inbox/' + first.id, 200, 'DELETE')
  await assert.rejects(stat(index), { code: 'ENOENT' })
  await page(b, thread, 1)
}
