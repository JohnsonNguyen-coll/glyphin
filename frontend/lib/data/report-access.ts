export function reportReadMessage(origin: string, id: string, address: string, expires: number) {
  return ['Glyphin report access', origin, id.toLowerCase(), address.toLowerCase(), String(expires)].join('\n')
}
