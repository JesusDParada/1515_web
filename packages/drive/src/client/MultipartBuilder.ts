const textEncoder = new TextEncoder();

export interface MultipartPayload {
  readonly contentType: string;
  readonly body: Uint8Array;
}

function concatBytes(chunks: readonly Uint8Array[]): Uint8Array {
  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}

export function buildMultipartRelatedBody(
  metadata: object,
  mimeType: string,
  content: Uint8Array,
  boundary: string = `1515-${crypto.randomUUID()}`
): MultipartPayload {
  const preamble = [
    `--${boundary}\r\n`,
    'Content-Type: application/json; charset=UTF-8\r\n\r\n',
    JSON.stringify(metadata),
    `\r\n--${boundary}\r\n`,
    `Content-Type: ${mimeType}\r\n\r\n`,
  ].join('');
  const closing = `\r\n--${boundary}--`;

  return {
    contentType: `multipart/related; boundary=${boundary}`,
    body: concatBytes([textEncoder.encode(preamble), content, textEncoder.encode(closing)]),
  };
}
