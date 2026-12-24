// Transport a flat list of tagged tokens as JSON. This avoids Date.toJSON(),
// Buffer.toJSON() and the conversion of nonfinite numbers to null.
function append(tokens, value) {
  if (value == null) tokens.push('null')
  else if (typeof value === 'boolean') tokens.push(String(value))
  else if (typeof value === 'string') tokens.push('text', value)
  else if (Buffer.isBuffer(value)) tokens.push('buffer', value.toString('hex'))
  else if (value instanceof Date) tokens.push('date', String(value.getTime()))
  else if (typeof value === 'number') {
    if (Number.isInteger(value)) tokens.push(value < 0 ? 'int' : 'uint', String(value))
    else {
      const bytes = Buffer.alloc(8)
      bytes.writeDoubleBE(value)
      tokens.push('float', bytes.toString('hex'))
    }
  } else if (Array.isArray(value)) {
    tokens.push('array', String(value.length))
    for (const item of value) append(tokens, item)
  } else {
    const keys = Object.keys(value)
    tokens.push('object', String(keys.length))
    for (const key of keys) {
      tokens.push(key)
      append(tokens, value[key])
    }
  }
}

function format(value) {
  const tokens = []
  append(tokens, value)
  return JSON.stringify(tokens)
}

export default function dynamicCases(c) {
  const today = new Date(1700000000123)
  return [{
    name: 'any',
    codec: c.any,
    values: [
      { hello: 'world', num: 42, neg: -42, arr: [{ yes: 1 }, { no: false }], nest: {}, today, float: 0.54 },
      new Array(3), null, undefined, true, false, '', 'Ω\0🍐', Buffer.alloc(0), Buffer.from([0, 255]),
      0, 42, -42, 0.54, Number.NaN, Infinity, -Infinity, new Date(-1), [], {},
      { '10': true, '2': 42, '01': 'text', '': [null, Buffer.from([42]), today] },
      [undefined, , 'x', [false, 0, -1.5]]
    ],
    format
  }]
}
