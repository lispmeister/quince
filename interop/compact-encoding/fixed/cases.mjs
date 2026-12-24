export default function cases(c) {
  return [3, 32, 64].map(width => ({
    name: 'fixed' + width,
    codec: width === 3 ? c.fixed(width) : c['fixed' + width],
    values: [Buffer.alloc(width, 'a'), Buffer.alloc(width, 'b'), Buffer.alloc(width, 0xff)],
    format: value => value.toString('hex')
  }))
}
