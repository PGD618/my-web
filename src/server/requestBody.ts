// 仅在服务端使用：流式有界读取请求/响应体，防止无 Content-Length 的分块大载荷耗尽内存。

export class PayloadTooLargeError extends Error {
  constructor(maxBytes: number) {
    super(`Payload exceeds maximum size of ${maxBytes} bytes`)
    this.name = 'PayloadTooLargeError'
  }
}

function concatUint8Arrays(chunks: Uint8Array[], totalBytes: number): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(new ArrayBuffer(totalBytes))
  let offset = 0
  for (const chunk of chunks) {
    result.set(chunk, offset)
    offset += chunk.byteLength
  }
  return result
}

/**
 * 以严格字节上限流式读取 Request/Response 主体。
 * 先校验 Content-Length，再逐块累加字节，超限即立刻取消底层流并抛 PayloadTooLargeError。
 */
export async function readBoundedBytes(
  message: Pick<Request | Response, 'headers' | 'body' | 'arrayBuffer'>,
  maxBytes: number
): Promise<Uint8Array<ArrayBuffer>> {
  const contentLengthHeader = message.headers.get('content-length')
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader)
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      try {
        await message.body?.cancel()
      } catch {
        // ignore stream cancel errors
      }
      throw new PayloadTooLargeError(maxBytes)
    }
  }

  if (!message.body) {
    const buf = await message.arrayBuffer()
    if (buf.byteLength > maxBytes) {
      throw new PayloadTooLargeError(maxBytes)
    }
    return new Uint8Array(buf)
  }

  const reader = message.body.getReader()
  const chunks: Uint8Array[] = []
  let totalBytes = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value || value.byteLength === 0) continue

      totalBytes += value.byteLength
      if (totalBytes > maxBytes) {
        try {
          await reader.cancel()
        } catch {
          // ignore cancel errors
        }
        throw new PayloadTooLargeError(maxBytes)
      }
      chunks.push(value)
    }
  } finally {
    try {
      reader.releaseLock()
    } catch {
      // ignore if already released
    }
  }

  return concatUint8Arrays(chunks, totalBytes)
}

export async function readBoundedText(
  message: Pick<Request | Response, 'headers' | 'body' | 'arrayBuffer'>,
  maxBytes: number
): Promise<string> {
  const bytes = await readBoundedBytes(message, maxBytes)
  return new TextDecoder('utf-8').decode(bytes)
}
