export function streamModelText(
  body: ReadableStream<Uint8Array>,
  service: string,
  decode: (event: string) => { text?: string; done?: boolean },
) {
  let buffer = ''
  let data: string[] = []
  let hasText = false
  const encoder = new TextEncoder()
  const decoder = new TextDecoder()
  return body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      buffer += decoder.decode(chunk, { stream: true })
      for (let end = buffer.indexOf('\n'); end !== -1; end = buffer.indexOf('\n')) {
        const line = buffer.slice(0, end).replace(/\r$/, '')
        buffer = buffer.slice(end + 1)
        if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''))
        if (line || !data.length) continue
        const { text, done } = decode(data.join('\n'))
        data = []
        if (text) {
          hasText = true
          controller.enqueue(encoder.encode(text))
        }
        if (done) {
          if (!hasText) throw new Error(service + ' returned no text')
          controller.terminate()
          return
        }
      }
    },
    flush() { throw new Error(service + ' stream ended early') },
  }))
}
