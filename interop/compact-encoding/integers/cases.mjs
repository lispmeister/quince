export default function cases(c) {
  const fixtures = [{
    name: 'int',
    codec: c.int,
    values: [42, -4200, 0, -1, 1, -126, 126, -127, 127, -32768, 32768,
      -2147483648, 2147483648, -(2 ** 52), 2 ** 52 - 1],
    format: String
  }]
  for (let bits = 8; bits <= 64; bits += 8) {
    // Limit JS comparisons to exact integers after ZigZag.
    const max = 2 ** Math.min(bits, 53) - 1
    const signedMax = Math.floor(max / 2)
    fixtures.push({
      name: 'uint' + bits, codec: c['uint' + bits], format: String,
      values: [0, 1, 255, Math.min(0x10203040506, max), max]
    }, {
      name: 'int' + bits, codec: c['int' + bits], format: String,
      values: [-signedMax - 1, -2, -1, 0, 1, 42, signedMax]
    })
  }
  return fixtures
}
