// The CLI carries fixed-width, big-endian lane bits. The formatter reads the actual
// typed view so signed values, negative zero and NaN bits survive formatting.
import { endianness } from 'node:os'

function laneBits(value) {
  const bytes = Buffer.from(value.buffer, value.byteOffset, value.byteLength)
  if (endianness() === 'BE') return bytes.toString('hex')
  const width = value.BYTES_PER_ELEMENT
  let text = ''
  for (let i = 0; i < bytes.length; i += width) {
    text += Buffer.from(bytes.subarray(i, i + width)).reverse().toString('hex')
  }
  return text
}

export default function cases(c) {
  const floats = [[1.1, -2.2, 3.3], [0, -0, Infinity, -Infinity, NaN]]
  const types = [
    [Uint16Array, [[1, 2, 3], [0xffff, 0x1234], Array(253).fill(0xff00)]],
    [Uint32Array, [[1], [42, 43], [0xffffffff, 0x01020304]]],
    [Int16Array, [[1, -2, 3], [-32768, 32767]]],
    [Int32Array, [[1, -2, 3], [-2147483648, 2147483647]]],
    [BigUint64Array, [[0x01020304n, 0x05060708n, 0x090a0b0cn], [0n, (1n << 64n) - 1n]]],
    [BigInt64Array, [[-0x01020304n, 0x05060708n, -0x090a0b0cn], [-(1n << 63n), (1n << 63n) - 1n]]],
    [Float32Array, floats],
    [Float64Array, floats]
  ]
  return types.map(([Type, vectors]) => {
    const name = Type.name.toLowerCase()
    return {
      name,
      codec: c[name],
      values: [new Type(), ...vectors.map(values => new Type(values)), new Type(vectors[1]).subarray(1)],
      format: laneBits
    }
  })
}
