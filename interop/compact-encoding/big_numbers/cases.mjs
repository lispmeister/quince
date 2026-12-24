export default function bigNumbers(c) {
  // Decimal text carries the full BigInt value across argv and JSON.
  const format = (value) => value.toString()
  const sign = 1n << 63n
  const limb = 1n << 64n
  const multiple = 0x0102030405060708090a0b0cn
  const sparse = (1n << 256n) + 1n
  return [
    {
      name: 'biguint64',
      codec: c.biguint64,
      values: [0n, 1n, 0x0102030405060708n, sign, limb - 1n],
      format
    },
    {
      name: 'bigint64',
      codec: c.bigint64,
      values: [-sign, -0x0102030405060708n, -1n, 0n, 1n, sign - 1n],
      format
    },
    {
      name: 'biguint',
      codec: c.biguint,
      values: [0n, 1n, limb - 1n, limb, multiple, sparse, 1n << (252n * 64n)],
      format
    },
    {
      name: 'bigint',
      codec: c.bigint,
      values: [-sparse, -multiple, -limb, -sign - 1n, -sign, -1n, 0n, 1n, sign - 1n, sign, limb, sparse],
      format
    }
  ]
}
