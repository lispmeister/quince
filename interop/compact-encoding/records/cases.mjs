export default function records(c) {
  const values = [
    {},
    { a: 'hello', b: 'world' },
    { z: 'last', 11: 'eleven', 3: 'three', '01': 'leading zero', a: 'first' },
    { '': '', ['__proto__']: 'own property', '雪': '☃', 'a\0b': 'x\0y' }
  ]
  return [
    { name: 'record', codec: c.record(c.string, c.string), values, format: JSON.stringify },
    {
      name: 'nested',
      codec: c.record(c.string, c.record(c.string, c.string)),
      values: [{}, { a: { b: 'record' }, c: { d: 'nested', e: 'test' } }, { empty: {}, full: values[2] }],
      format: JSON.stringify
    },
    { name: 'stringRecord', codec: c.stringRecord, values, format: JSON.stringify }
  ]
}
