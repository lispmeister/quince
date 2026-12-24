// Use the complete binary64 value across the process boundary. For large
// lexints the reference decoder can legitimately differ from the input.
function format(value) {
  const bits = Buffer.alloc(8)
  bits.writeDoubleBE(value)
  return bits.toString('hex')
}

export default function lexintCases(c) {
  const lexint = { name: 'lexint', codec: c.lexint, format }
  return [
    {
      ...lexint,
      values: [
        0, 1, 250, 251, 255, 256, 65535, 65536, 0xffffff, 0x1000000,
        0xffffffff, 2 ** 32 + 251, 2 ** 33, 2 ** 33 + 251,
        Number.MAX_SAFE_INTEGER, 2 ** 53, 1e55, 1.0000000000001e55,
        2 ** 282, 2 ** 283, 2 ** 287, 2 ** 288, Number.MAX_VALUE
      ]
    },
    {
      ...lexint,
      // v2.19.0 writes exponent -1 as ff. A standalone decode fails.
      rejectDecode: true,
      values: [2 ** 32, 2 ** 32 + 1, 2 ** 32 + 250]
    }
  ]
}
