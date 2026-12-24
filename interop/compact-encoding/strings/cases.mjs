// Use UTF-8 hex on argv so embedded NUL is representable.
const hex = value => Buffer.from(value, 'utf8').toString('hex')

export default function cases(c) {
  return [
    {
      name: 'string',
      codec: c.string,
      values: ['', '🌾', 'høsten er fin', 'a\0b', 'é'.repeat(126) + '!'],
      format: hex
    },
    {
      name: 'raw_string',
      codec: c.raw.string,
      values: ['', 'hello world', '🌾', 'a\0b'],
      format: hex,
      raw: true
    }
  ]
}
