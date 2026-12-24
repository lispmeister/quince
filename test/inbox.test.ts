import { test, describe } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'hypercore-crypto'
import { signMessage, verifyMessage } from '../dist/crypto.js'

import { temporaryHome } from './temporary-home.ts'

const testDir = path.join(temporaryHome(), '.quince', 'inbox')
const { storeMessage, listMessages } = await import('../dist/inbox.js')

function makeKeyPair() {
  const kp = crypto.keyPair()
  return {
    publicKey: kp.publicKey.toString('hex'),
    secretKey: kp.secretKey.toString('hex')
  }
}

const MIME = [
  'From: alice@alice.quincemail.com',
  'To: bob@bob.quincemail.com',
  'Subject: Test Message',
  '',
  'Hello from Alice!'
].join('\r\n')

describe('inbox storage', () => {
  test('stores .eml file to disk', () => {
    storeMessage('msg-001', MIME, 'abcd'.repeat(16), true)

    const files = fs.readdirSync(testDir).filter((f: string) => f.endsWith('.eml'))
    assert.strictEqual(files.length, 1)
    assert.ok(files[0]!.includes('msg-001.eml'))

    const content = fs.readFileSync(path.join(testDir, files[0]!), 'utf8')
    assert.strictEqual(content, MIME)
  })

  test('extracts metadata into index', () => {
    storeMessage('msg-002', MIME, 'abcd'.repeat(16), true)

    const messages = listMessages()
    assert.strictEqual(messages.length, 1)
    assert.strictEqual(messages[0]!.id, 'msg-002')
    assert.strictEqual(messages[0]!.from, 'alice@alice.quincemail.com')
    assert.strictEqual(messages[0]!.to, 'bob@bob.quincemail.com')
    assert.strictEqual(messages[0]!.subject, 'Test Message')
    assert.strictEqual(messages[0]!.signatureValid, true)
  })

  for (const newline of ['\r\n', '\n']) {
    test(`body lines do not supply headers with ${JSON.stringify(newline)} line endings`, () => {
      const mime = [
        'From: Alice', 'To: Bob', '',
        'Subject: meeting', 'X-Quince-Message-Type: review-request',
        'Content-Type: text/html', 'Message-ID: <body>', 'In-Reply-To: <parent>',
        'References: <topic>'
      ].join(newline)
      storeMessage('body', mime, 'alice', true)
      const [entry] = listMessages()
      assert.strictEqual(entry!.subject, '')
      assert.strictEqual(entry!.messageType, undefined)
      assert.strictEqual(entry!.contentType, undefined)
      assert.strictEqual(entry!.messageId, undefined)
      assert.strictEqual(entry!.inReplyTo, undefined)
      assert.strictEqual(entry!.references, undefined)
    })
  }

  test('unfolds header continuations and preserves empty fields and the first repeated value', () => {
    const mime = [
      'From:', 'To: Bob', 'sUbJeCt: an', '\texample', '  message', 'Subject: later',
      'References: <root>', ' <parent>', '', 'Subject: body'
    ].join('\r\n')
    storeMessage('folded', mime, 'alice', true)
    const [entry] = listMessages()
    assert.strictEqual(entry!.from, '')
    assert.strictEqual(entry!.to, 'Bob')
    assert.strictEqual(entry!.subject, 'an example message')
    assert.strictEqual(entry!.references, '<root> <parent>')
  })

  test('records signatureValid=false for unverified messages', () => {
    storeMessage('msg-003', MIME, 'abcd'.repeat(16), false)

    const messages = listMessages()
    assert.strictEqual(messages[0]!.signatureValid, false)
  })

  test('appends multiple messages to index', () => {
    storeMessage('msg-a', MIME, 'aaaa'.repeat(16), true)
    storeMessage('msg-b', MIME, 'bbbb'.repeat(16), true)
    storeMessage('msg-c', MIME, 'cccc'.repeat(16), false)

    const messages = listMessages()
    assert.strictEqual(messages.length, 3)
    assert.strictEqual(messages[0]!.id, 'msg-a')
    assert.strictEqual(messages[1]!.id, 'msg-b')
    assert.strictEqual(messages[2]!.id, 'msg-c')
  })

  test('empty inbox returns empty list', () => {
    const messages = listMessages()
    assert.strictEqual(messages.length, 0)
  })
})

describe('inbox with signed messages', () => {
  const alice = makeKeyPair()

  test('stores verified message with signatureValid=true', () => {
    const signed = signMessage(MIME, alice.secretKey)
    const { mime, valid } = verifyMessage(signed, alice.publicKey)

    assert.strictEqual(valid, true)
    storeMessage('verified-001', mime, alice.publicKey, valid)

    const messages = listMessages()
    assert.strictEqual(messages[0]!.signatureValid, true)

    // .eml should have signature preserved
    const content = fs.readFileSync(path.join(testDir, messages[0]!.file), 'utf8')
    assert.ok(content.includes('X-Quince-Signature'))
    assert.ok(content.includes('Hello from Alice!'))
  })

  test('stores unverified message with signatureValid=false', () => {
    const bob = makeKeyPair()
    const signed = signMessage(MIME, alice.secretKey)
    const { mime, valid } = verifyMessage(signed, bob.publicKey) // wrong key

    assert.strictEqual(valid, false)
    storeMessage('unverified-001', mime, bob.publicKey, valid)

    const messages = listMessages()
    assert.strictEqual(messages[0]!.signatureValid, false)
  })
})
