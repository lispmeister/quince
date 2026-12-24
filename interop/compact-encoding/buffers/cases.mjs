const hex = value => value === null ? 'null' : Buffer.from(value).toString('hex')

export default function cases(c) {
  return [
    {
      name: 'buffer',
      codec: c.buffer,
      values: [Buffer.from('hi'), Buffer.from('hello'), null, Buffer.alloc(0), Buffer.from([0, 0xff]), Buffer.alloc(253, 0x7f)],
      format: hex
    },
    {
      name: 'arraybuffer',
      codec: c.arraybuffer,
      values: [new ArrayBuffer(0), new Uint8Array(4).fill(97).buffer, new Uint8Array(8).fill(98).buffer],
      format: hex
    },
    {
      name: 'raw',
      codec: c.raw,
      values: [Buffer.alloc(0), Buffer.from('hi'), Buffer.from([0, 0xff, 0])],
      format: hex,
      raw: true
    },
    {
      name: 'raw_uint8array',
      codec: c.raw.uint8array,
      values: [Uint8Array.of(), Uint8Array.of(1, 2, 3, 4), Uint8Array.of(4, 5, 6, 7).subarray(1, 3)],
      format: hex,
      raw: true
    }
  ]
}
