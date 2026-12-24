function endpoint({ host, family, port }) {
  // The encoder takes the host literal alone to infer the family.
  return [family ?? (host.includes(':') ? 6 : 4), host, port].join('|')
}

export default function cases(c) {
  const v4 = ['1.2.3.4', '0.0.0.0', '255.255.255.255', '127.0.0.1']
  const v6 = [
    '1:2:3:4:5:6:7:8', '1:2::7:8', '::5:6:7:8', '1:2:3:4::',
    '::', '::abcd', '::ABCD', '2001:0DB8::0001', '::1'
  ]
  const addresses = hosts => hosts.map((host, i) => ({ host, port: [1234, 0, 65535][i % 3] }))
  return [
    { name: 'port', codec: c.port, values: [0x1234, 0, 255, 256, 65535], format: String },
    { name: 'ipv4', codec: c.ipv4, values: v4, format: String },
    { name: 'ipv6', codec: c.ipv6, values: v6, format: String },
    { name: 'ip', codec: c.ip, values: v4.concat(v6), format: String },
    { name: 'ipv4_address', codec: c.ipv4Address, values: addresses(v4), format: endpoint },
    { name: 'ipv6_address', codec: c.ipv6Address, values: addresses(v6), format: endpoint },
    { name: 'ip_address', codec: c.ipAddress, values: addresses(v4.concat(v6)), format: endpoint }
  ]
}
