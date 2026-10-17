interface PresignedTarget {
  url: string
  method: string
  headers: unknown
}

/** Uploads to a presigned storage URL as the browser would. */
export async function putPresigned(target: PresignedTarget, bytes: Buffer) {
  const response = await fetch(target.url, {
    method: target.method,
    headers: target.headers as Record<string, string>,
    body: new Uint8Array(bytes),
  })
  if (!response.ok) {
    throw new Error(`Upload to storage failed: ${response.status}`)
  }
}
