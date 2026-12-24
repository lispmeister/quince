import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import test from 'node:test'
import crypto from 'hypercore-crypto'
import { signMessage, verifyMessage } from '../../../src/crypto.ts'

// Resolve the TypeScript session's compiled import against the same checkout.
// No dist/ tree is needed and the hook is removed before running tests.
const sessionURL = new URL('../../../src/smtp/session.ts', import.meta.url)
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL === sessionURL.href && specifier === './parser.js') {
      return next('./parser.ts', context)
    }
    return next(specifier, context)
  }
})
const { SmtpSession } = await import(sessionURL)
hooks.deregister()

const adapter = process.argv[2]
assert(adapter, 'Usage: node interop/mail/codec/verify.mjs PATH_TO_MAIL_CODEC')
const alice = crypto.keyPair(Buffer.alloc(32, 1))
const bob = crypto.keyPair(Buffer.alloc(32, 2))
const sender = 'user@' + alice.publicKey.toString('hex') + '.quincemail.com'
const recipient = 'user@' + bob.publicKey.toString('hex') + '.quincemail.com'
const headers = 'From: ' + sender + '\r\nTo: ' + recipient + '\r\nSubject: Quince\r\nMessage-ID: <test@quincemail.com>\r\n\r\n'
const commands = 'EHLO test\r\nMAIL FROM:<' + sender + '>\r\nRCPT TO:<' + recipient + '>\r\nDATA\r\n'
const maxBytes = 10 * 1024 * 1024
const sign = mime => signMessage(mime, alice.secretKey.toString('hex'))
const valid = mime => verifyMessage(mime, alice.publicKey.toString('hex')).valid

function run(operation, input, status = 0) {
  const result = spawnSync(adapter, [operation], {
    input, encoding: 'utf8', timeout: 15000, maxBuffer: 2 * maxBytes + 8192
  })
  assert.ifError(result.error)
  assert.equal(result.status, status, operation + ' ' + result.stderr)
  return result.stdout
}

function smtp(mime) {
  return commands + mime.replace(/^\./gm, '..') + '\r\n.\r\n'
}

test('existing JS and Blood signatures agree byte-for-byte, including UTF-8 and trailing newlines', () => {
  for (const body of ['', 'Hello!', '🍐 résumé\r\n.\r\n..\r\n..test\r\n', 'end\r\n\r\n']) {
    const unsigned = headers + body
    const signed = sign(unsigned)
    const native = run('sign', unsigned)
    assert.equal(native, signed)
    assert(valid(native))
    run('verify', signed)
    assert.equal(run('receive', smtp(signed)), signed)
  }
})

test('the existing JS SMTP session unescapes Blood DATA exactly', () => {
  const signed = sign(headers + '🍐\r\n.\r\n..\r\n.leading dot\r\n')
  const transcript = run('send', signed)
  let delivered
  const session = new SmtpSession({
    hostname: 'quince.local',
    localUser: 'user',
    onMessage: async (from, to, data) => { delivered = { from, to, data } }
  })
  const lines = transcript.split('\r\n')
  assert.equal(lines.pop(), '')
  for (const line of lines) {
    const reply = session.processLine(line)
    assert(!/^[45]/.test(reply), reply)
  }
  assert.deepEqual(delivered, { from: sender, to: recipient, data: signed })
})

test('native multipart text and binary attachment round-trip through the JS signature verifier', () => {
  const mime = run('compose', 'first\n.\nlast')
  assert(valid(mime))
  assert.equal(mime, sign(mime.replace(/\r\nX-Quince-Signature: [a-f0-9]{128}/, '')))
  const boundary = /multipart\/mixed; boundary="([^"]+)"/.exec(mime)[1]
  const parts = mime.split('--' + boundary)
  assert.equal(parts.length, 4)
  assert.equal(parts[3], '--\r\n')
  assert(parts[1].endsWith('\r\n\r\nfirst\r\n.\r\nlast\r\n'))
  assert(parts[2].includes('Content-Disposition: attachment; filename="test.bin"'))
  const encoded = parts[2].split('\r\n\r\n')[1].trim()
  assert(encoded.split('\r\n').every(line => line.length <= 76))
  assert.deepEqual(Buffer.from(encoded, 'base64'), Buffer.from(Array.from({ length: 256 }, (_, i) => i)))
  assert.equal(run('receive', smtp(mime)), mime)
})

test('long multipart text preserves Unicode and the exact signed transfer encoding', () => {
  const text = 'é'.repeat(500) + '\n.\nafter'
  const mime = run('compose', text)
  assert(valid(mime))
  const boundary = /multipart\/mixed; boundary="([^"]+)"/.exec(mime)[1]
  const part = mime.split('--' + boundary)[1]
  assert(part.includes('Content-Transfer-Encoding: base64'))
  const encoded = part.split('\r\n\r\n')[1].trim()
  assert(encoded.split('\r\n').every(line => line.length <= 76))
  assert.equal(Buffer.from(encoded, 'base64').toString(), text.replaceAll('\n', '\r\n'))
  assert.equal(run('receive', smtp(mime)), mime)
})

test('signature validation and authenticated envelope binding are separate checks', () => {
  const mime = sign(headers + 'signed')
  for (const forged of [mime.replace(sender, recipient), mime.replace(recipient, sender)]) {
    assert(valid(forged))
    run('verify', forged, 1)
    run('receive', smtp(forged), 1)
  }
  run('receive', smtp(mime).replace(sender, recipient), 1)
  run('verify', mime + 'tampered', 1)
  run('sign', mime, 1)
  run('receive', smtp(headers + 'unsigned'), 1)
})

test('the complete signed MIME limit includes headers and the signature', { timeout: 45000 }, () => {
  const overhead = Buffer.byteLength(sign(headers))
  const full = sign(headers + 'x'.repeat(maxBytes - overhead))
  assert.equal(Buffer.byteLength(full), maxBytes)
  assert.equal(run('receive', smtp(full)), full)
  const oversized = sign(headers + 'x'.repeat(maxBytes - overhead + 1))
  assert(valid(oversized))
  run('receive', smtp(oversized), 1)
  run('verify', oversized, 1)
})
