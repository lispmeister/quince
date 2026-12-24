import fs from 'fs'
import path from 'path'
import { getConfigDir, ensureConfigDir } from './config.js'

export interface InboxEntry {
  id: string
  file: string
  from: string
  to: string
  subject: string
  senderPubkey: string
  signatureValid: boolean
  receivedAt: number
  contentType?: string
  messageType?: string
  messageId?: string
  inReplyTo?: string
  references?: string
}

const INBOX_DIR_NAME = 'inbox'
const INDEX_FILE = 'index.json'

function getInboxDir(): string {
  return path.join(getConfigDir(), INBOX_DIR_NAME)
}

function getIndexPath(): string {
  return path.join(getInboxDir(), INDEX_FILE)
}

function ensureInboxDir(): void {
  ensureConfigDir()
  const dir = getInboxDir()
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
}

function parseHeaders(mime: string): Map<string, string> {
  const end = mime.search(/(?:^|\r?\n)\r?\n/)
  const block = end < 0 ? mime : mime.slice(0, end)
  const headers = new Map<string, string>()
  for (const line of block.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const colon = line.indexOf(':')
    if (colon < 1) continue
    const name = line.slice(0, colon).toLowerCase()
    if (!headers.has(name)) headers.set(name, line.slice(colon + 1).trim())
  }
  return headers
}

function loadIndex(): InboxEntry[] {
  const indexPath = getIndexPath()
  try {
    if (fs.existsSync(indexPath)) {
      const content = fs.readFileSync(indexPath, 'utf8') as string
      return JSON.parse(content)
    }
  } catch (err) {
    console.error('Failed to load inbox index:', err)
  }
  return []
}

function saveIndex(entries: InboxEntry[]): void {
  const indexPath = getIndexPath()
  try {
    fs.writeFileSync(indexPath, JSON.stringify(entries, null, 2))
  } catch (err) {
    console.error('Failed to save inbox index:', err)
  }
}

export function storeMessage(
  id: string,
  mime: string,
  senderPubkey: string,
  signatureValid: boolean
): InboxEntry {
  ensureInboxDir()

  const receivedAt = Date.now()
  const filename = `${receivedAt}-${id}.eml`
  const filepath = path.join(getInboxDir(), filename)

  // Write .eml file
  fs.writeFileSync(filepath, mime)

  // Extract metadata from headers
  const headers = parseHeaders(mime)
  const entry: InboxEntry = {
    id,
    file: filename,
    from: headers.get('from') ?? '',
    to: headers.get('to') ?? '',
    subject: headers.get('subject') ?? '',
    senderPubkey,
    signatureValid,
    receivedAt
  }

  // Extract optional headers (only set if present)
  const contentType = headers.get('content-type')
  if (contentType) entry.contentType = contentType
  const messageType = headers.get('x-quince-message-type')
  if (messageType) entry.messageType = messageType
  const messageId = headers.get('message-id')
  if (messageId) entry.messageId = messageId
  const inReplyTo = headers.get('in-reply-to')
  if (inReplyTo) entry.inReplyTo = inReplyTo
  const references = headers.get('references')
  if (references) entry.references = references

  // Append to index
  const index = loadIndex()
  index.push(entry)
  saveIndex(index)

  return entry
}

export function listMessages(): InboxEntry[] {
  return loadIndex()
}

export function getMessage(id: string): InboxEntry | null {
  const index = loadIndex()
  return index.find(e => e.id === id) ?? null
}

export function getMessageContent(entry: InboxEntry): string | null {
  const filepath = path.join(getInboxDir(), entry.file)
  try {
    if (fs.existsSync(filepath)) {
      return fs.readFileSync(filepath, 'utf8') as string
    }
  } catch (err) {
    console.error(`Failed to read message ${entry.file}:`, err)
  }
  return null
}

export function deleteMessage(entry: InboxEntry): void {
  const filepath = path.join(getInboxDir(), entry.file)

  // Remove .eml file
  try {
    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath)
    }
  } catch (err) {
    console.error(`Failed to delete message file ${entry.file}:`, err)
  }

  // Remove from index
  const index = loadIndex()
  const filtered = index.filter(e => e.id !== entry.id)
  saveIndex(filtered)
}

export function getInboxPath(): string {
  return getInboxDir()
}
