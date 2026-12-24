export default function dateCases(c) {
  return [{
    name: 'date',
    codec: c.date,
    values: [
      -8640000000000000, -4503599627370497, -4503599627370496, -2208988800000,
      -127, -126, -1, 0, 1, 126, 127, 1700000000123, 8640000000000000
    ].map(ms => new Date(ms)),
    format: date => String(date.getTime())
  }]
}
