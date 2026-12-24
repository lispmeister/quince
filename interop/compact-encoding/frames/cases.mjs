export default function frames(c) {
  return [
    {
      name: 'frame_uint',
      codec: c.frame(c.uint),
      values: [0, 42, 252, 253, 4200, 65536, 4294967296, Number.MAX_SAFE_INTEGER],
      format: String
    },
    {
      name: 'frame_string',
      codec: c.frame(c.string),
      values: ['', 'quince', '雪', 'x'.repeat(252)],
      format: (value) => value
    }
  ]
}
