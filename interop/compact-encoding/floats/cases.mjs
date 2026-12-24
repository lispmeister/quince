// Transport IEEE 754 bits in big-endian hex so the CLI preserves -0 and NaN.
// Compact Encoding writes the actual wire bytes in little-endian order.
export default function cases(c) {
  const common = [162.2377294, 0, -0, 0.1 + 0.2, Infinity, -Infinity, NaN]
  return [
    {
      name: 'float32', codec: c.float32,
      values: [...common, 2 ** -149, ...[1, -1].map(sign => sign * (2 - 2 ** -23) * 2 ** 127)],
      format(value) {
        const bits = Buffer.alloc(4)
        bits.writeFloatBE(value)
        return bits.toString('hex')
      }
    },
    {
      name: 'float64', codec: c.float64,
      values: [...common, Number.MIN_VALUE, Number.MAX_VALUE, -Number.MAX_VALUE],
      format(value) {
        const bits = Buffer.alloc(8)
        bits.writeDoubleBE(value)
        return bits.toString('hex')
      }
    }
  ]
}
