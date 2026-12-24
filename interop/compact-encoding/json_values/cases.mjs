export default function cases(c) {
  const values = [
    { a: 1, b: 2 }, {}, [], null, true, false, 0,
    '🌾 høsten er fin\0\n\b\f\r\t\u001a"\\',
    { z: [{ 4: '🌾', b: false, a: null }], '01': 'leading', 42: 0, 0: 1, a: 'last' },
    [-0, 1e-6, -1.3e20, 1e+21, 1e-7, 42.12, Number.MIN_VALUE, Number.MAX_VALUE],
    { large: 'ø'.repeat(130) }
  ]
  return [
    { name: 'json', codec: c.json, values, format: JSON.stringify },
    { name: 'raw_json', codec: c.raw.json, values, format: JSON.stringify, raw: true }
  ]
}
