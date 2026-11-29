const loopbackHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i

export function requestOrigin(request: Request) {
  const incoming = new URL(request.url)
  const configured = process.env.GLYPHIN_APP_ORIGIN
  if (configured) {
    const url = new URL(configured)
    if (url.protocol !== 'https:' || url.href !== url.origin + '/') throw new Error('Expected a public HTTPS origin')
    return url.origin
  }
  const host = request.headers.get('host')
  if (process.env.NODE_ENV === 'development' && incoming.protocol === 'http:' && loopbackHost.test(incoming.host)
    && host && loopbackHost.test(host)) return new URL('http://' + host).origin
  return incoming.origin
}
