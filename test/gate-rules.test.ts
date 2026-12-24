import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { GateEntry } from '../dist/gate.js'
import type { GateRule } from '../dist/gate-rules.js'
import { handleReorderGateRules } from '../dist/http/handlers.js'
import { temporaryHome } from './temporary-home.ts'

temporaryHome()
const { loadRules, addRule, updateRule, removeRule, reorderRules, saveRules, evaluateRules } =
  await import('../dist/gate-rules.js')

function evaluate(rules: GateRule[], entry: GateEntry, mime: string) {
  saveRules(rules)
  return evaluateRules(entry, mime)
}

function makeEntry(overrides: Partial<GateEntry> = {}): GateEntry {
  return {
    id: 'test-id',
    file: 'test.eml',
    from: 'Alice <alice@example.com>',
    to: 'Bob <bob@quince.test>',
    subject: 'Hello World',
    receivedAt: Date.now(),
    senderEmail: 'alice@example.com',
    payment: { method: 'lightning', amount: 1, currency: 'sats', invoiceId: 'inv1' },
    status: 'pending',
    ...overrides
  }
}

// --- addRule ---

test('addRule creates and persists a rule', () => {
  const rule = addRule('accept', { from: 'alice@example.com' })
  assert.strictEqual(typeof rule.id, 'string')
  assert.strictEqual(rule.action, 'accept')
  assert.strictEqual(rule.conditions.from, 'alice@example.com')
  assert.strictEqual(typeof rule.createdAt, 'number')

  const rules = loadRules()
  assert.strictEqual(rules.length, 1)
  assert.strictEqual(rules[0]!.id, rule.id)
})

test('addRule appends multiple rules in order', () => {
  addRule('accept', { from: 'a@a.com' })
  addRule('reject', { fromDomain: 'spam.com' })
  const rules = loadRules()
  assert.strictEqual(rules.length, 2)
  assert.strictEqual(rules[0]!.action, 'accept')
  assert.strictEqual(rules[1]!.action, 'reject')
})

// --- updateRule ---

test('updateRule updates existing rule', () => {
  const rule = addRule('accept', { from: 'alice@example.com' })
  const updated = updateRule(rule.id, 'reject', { subjectContains: 'spam' })
  assert.notStrictEqual(updated, null)
  assert.strictEqual(updated!.action, 'reject')
  assert.strictEqual(updated!.conditions.subjectContains, 'spam')
  assert.strictEqual(updated!.conditions.from, undefined)

  const rules = loadRules()
  assert.strictEqual(rules[0]!.action, 'reject')
})

test('updateRule returns null for unknown id', () => {
  const result = updateRule('nonexistent', 'accept', {})
  assert.strictEqual(result, null)
})

// --- removeRule ---

test('removeRule deletes a rule', () => {
  const rule = addRule('accept', { from: 'alice@example.com' })
  const removed = removeRule(rule.id)
  assert.strictEqual(removed, true)
  assert.strictEqual(loadRules().length, 0)
})

test('removeRule returns false for unknown id', () => {
  assert.strictEqual(removeRule('no-such-id'), false)
})

// --- reorderRules ---

test('reorderRules reorders by provided id array', () => {
  const r1 = addRule('accept', { from: 'a@a.com' })
  const r2 = addRule('reject', { fromDomain: 'b.com' })
  const r3 = addRule('accept', { subjectContains: 'urgent' })

  const reordered = reorderRules([r3.id, r1.id, r2.id])
  assert.ok(reordered)
  assert.deepStrictEqual(reordered.map(r => r.id), [r3.id, r1.id, r2.id])
})

test('reorderRules appends unlisted rules at the end', () => {
  const r1 = addRule('accept', { from: 'a@a.com' })
  const r2 = addRule('reject', { fromDomain: 'b.com' })
  const r3 = addRule('accept', { subjectContains: 'urgent' })

  const reordered = reorderRules([r2.id])
  assert.deepStrictEqual(reordered, [r2, r1, r3])
  assert.deepStrictEqual(loadRules(), reordered)
})

test('rejects repeated and unknown IDs without modifying the stored rules', () => {
  const a = addRule('accept', { from: 'a@a.com' })
  const b = addRule('reject', { fromDomain: 'b.com' })
  for (const ids of [[a.id, a.id, b.id], [b.id, a.id, b.id], [b.id, 'missing']]) {
    assert.equal(reorderRules(ids), null)
    assert.deepEqual(loadRules(), [a, b])
  }
})

test('HTTP rejects malformed IDs and returns the persisted permutation on success', () => {
  const a = addRule('accept', { from: 'a@a.com' })
  const b = addRule('reject', { fromDomain: 'b.com' })
  const request = (payload: unknown) => handleReorderGateRules(
    { body: JSON.stringify(payload) }, {}, { reorderGateRules: reorderRules }
  )
  for (const payload of [null, {}, { ids: 1 }, { ids: [b.id, null] },
    { ids: [b.id, b.id] }, { ids: ['missing', b.id] }]) {
    assert.equal(request(payload).status, 400)
    assert.deepEqual(loadRules(), [a, b])
  }
  const response = request({ ids: [b.id, a.id] })
  assert.equal(response.status, 200)
  assert.deepEqual(JSON.parse(response.body).rules, [b, a])
  assert.deepEqual(loadRules(), [b, a])
})

// --- evaluateRules ---

test('evaluateRules: no rules → pending', () => {
  assert.strictEqual(evaluate([], makeEntry(), ''), 'pending')
})

test('evaluateRules: from exact match → accept', () => {
  const rules: GateRule[] = [{ id: '1', action: 'accept', conditions: { from: 'alice@example.com' }, createdAt: 0 }]
  assert.strictEqual(evaluate(rules, makeEntry({ senderEmail: 'alice@example.com' }), ''), 'accept')
})

test('evaluateRules: from exact match is case-insensitive', () => {
  const rules: GateRule[] = [{ id: '1', action: 'reject', conditions: { from: 'ALICE@EXAMPLE.COM' }, createdAt: 0 }]
  assert.strictEqual(evaluate(rules, makeEntry({ senderEmail: 'alice@example.com' }), ''), 'reject')
})

test('evaluateRules: from mismatch → pending', () => {
  const rules: GateRule[] = [{ id: '1', action: 'accept', conditions: { from: 'bob@example.com' }, createdAt: 0 }]
  assert.strictEqual(evaluate(rules, makeEntry({ senderEmail: 'alice@example.com' }), ''), 'pending')
})

test('evaluateRules: fromDomain exact match → accept', () => {
  const rules: GateRule[] = [{ id: '1', action: 'accept', conditions: { fromDomain: 'github.com' }, createdAt: 0 }]
  assert.strictEqual(evaluate(rules, makeEntry({ senderEmail: 'noreply@github.com' }), ''), 'accept')
})

test('evaluateRules: wildcard domain *.github.com matches github.com', () => {
  const rules: GateRule[] = [{ id: '1', action: 'accept', conditions: { fromDomain: '*.github.com' }, createdAt: 0 }]
  assert.strictEqual(evaluate(rules, makeEntry({ senderEmail: 'a@github.com' }), ''), 'accept')
})

test('evaluateRules: wildcard domain *.github.com matches sub.github.com', () => {
  const rules: GateRule[] = [{ id: '1', action: 'accept', conditions: { fromDomain: '*.github.com' }, createdAt: 0 }]
  assert.strictEqual(evaluate(rules, makeEntry({ senderEmail: 'a@sub.github.com' }), ''), 'accept')
})

test('evaluateRules: wildcard domain *.github.com does not match othergithub.com', () => {
  const rules: GateRule[] = [{ id: '1', action: 'accept', conditions: { fromDomain: '*.github.com' }, createdAt: 0 }]
  assert.strictEqual(evaluate(rules, makeEntry({ senderEmail: 'a@othergithub.com' }), ''), 'pending')
})

test('evaluateRules: subjectContains match (case-insensitive)', () => {
  const rules: GateRule[] = [{ id: '1', action: 'reject', conditions: { subjectContains: 'URGENT' }, createdAt: 0 }]
  assert.strictEqual(evaluate(rules, makeEntry({ subject: 'This is urgent please read' }), ''), 'reject')
})

test('evaluateRules: subjectContains mismatch → pending', () => {
  const rules: GateRule[] = [{ id: '1', action: 'reject', conditions: { subjectContains: 'SPAM' }, createdAt: 0 }]
  assert.strictEqual(evaluate(rules, makeEntry({ subject: 'Hello World' }), ''), 'pending')
})

test('evaluateRules: bodyContains match', () => {
  const rules: GateRule[] = [{ id: '1', action: 'reject', conditions: { bodyContains: 'buy now' }, createdAt: 0 }]
  assert.strictEqual(evaluate(rules, makeEntry(), 'Click here to BUY NOW and save!'), 'reject')
})

test('evaluateRules: bodyContains mismatch → pending', () => {
  const rules: GateRule[] = [{ id: '1', action: 'reject', conditions: { bodyContains: 'buy now' }, createdAt: 0 }]
  assert.strictEqual(evaluate(rules, makeEntry(), 'Hello, how are you?'), 'pending')
})

test('evaluateRules: headerMatch matches', () => {
  const rules: GateRule[] = [{ id: '1', action: 'accept', conditions: { headerMatch: { name: 'X-Mailer', value: 'sendgrid' } }, createdAt: 0 }]
  const body = 'X-Mailer: SendGrid v7\r\nContent-Type: text/plain\r\n\r\nHello'
  assert.strictEqual(evaluate(rules, makeEntry(), body), 'accept')
})

test('evaluateRules: headerMatch mismatch → pending', () => {
  const rules: GateRule[] = [{ id: '1', action: 'accept', conditions: { headerMatch: { name: 'X-Mailer', value: 'sendgrid' } }, createdAt: 0 }]
  const body = 'X-Mailer: Mailchimp\r\n\r\nHello'
  assert.strictEqual(evaluate(rules, makeEntry(), body), 'pending')
})

test('evaluateRules: hasAttachment true matches multipart MIME', () => {
  const rules: GateRule[] = [{ id: '1', action: 'reject', conditions: { hasAttachment: true }, createdAt: 0 }]
  const body = 'Content-Type: multipart/mixed; boundary="abc"\r\n\r\n--abc\r\nContent-Type: text/plain\r\nHello'
  assert.strictEqual(evaluate(rules, makeEntry(), body), 'reject')
})

test('evaluateRules: hasAttachment false does not match multipart', () => {
  const rules: GateRule[] = [{ id: '1', action: 'reject', conditions: { hasAttachment: false }, createdAt: 0 }]
  const body = 'Content-Type: multipart/mixed; boundary="abc"\r\n\r\nHello'
  assert.strictEqual(evaluate(rules, makeEntry(), body), 'pending')
})

test('evaluateRules: hasAttachment true matches Content-Disposition attachment', () => {
  const rules: GateRule[] = [{ id: '1', action: 'reject', conditions: { hasAttachment: true }, createdAt: 0 }]
  const body = 'Content-Disposition: attachment; filename="file.pdf"\r\n\r\ndata'
  assert.strictEqual(evaluate(rules, makeEntry(), body), 'reject')
})

test('evaluateRules: first-match-wins ordering', () => {
  const rules: GateRule[] = [
    { id: '1', action: 'accept', conditions: { from: 'alice@example.com' }, createdAt: 0 },
    { id: '2', action: 'reject', conditions: { from: 'alice@example.com' }, createdAt: 0 }
  ]
  assert.strictEqual(evaluate(rules, makeEntry({ senderEmail: 'alice@example.com' }), ''), 'accept')
})

test('evaluateRules: AND conditions — all must match', () => {
  const rules: GateRule[] = [
    { id: '1', action: 'reject', conditions: { from: 'alice@example.com', subjectContains: 'invoice' }, createdAt: 0 }
  ]
  // Only from matches, not subject → no match
  assert.strictEqual(evaluate(rules, makeEntry({ senderEmail: 'alice@example.com', subject: 'Hello' }), ''), 'pending')
  // Both match → reject
  assert.strictEqual(evaluate(rules, makeEntry({ senderEmail: 'alice@example.com', subject: 'Your Invoice #42' }), ''), 'reject')
})

test('evaluateRules: AND conditions — fromDomain + bodyContains', () => {
  const rules: GateRule[] = [
    { id: '1', action: 'accept', conditions: { fromDomain: 'bank.com', bodyContains: 'statement' }, createdAt: 0 }
  ]
  const entry = makeEntry({ senderEmail: 'noreply@bank.com' })
  assert.strictEqual(evaluate(rules, entry, 'Your monthly statement is ready'), 'accept')
  assert.strictEqual(evaluate(rules, entry, 'Click here to reset your password'), 'pending')
})
