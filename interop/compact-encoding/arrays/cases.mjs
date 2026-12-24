export default function arrays(c) {
  const values = [[], [true], [true, false, true], [false, false, true, true]]
  return [
    { name: 'array', codec: c.array(c.bool), values, format: JSON.stringify },
    { name: 'raw_array', codec: c.raw.array(c.bool), values, format: JSON.stringify, raw: true },
    {
      name: 'uint_array',
      codec: c.array(c.uint),
      values: [[], [0, 252, 253, 65535, 65536, 4294967296], Array.from({ length: 253 }, (_, i) => i)],
      format: JSON.stringify
    }
  ]
}
