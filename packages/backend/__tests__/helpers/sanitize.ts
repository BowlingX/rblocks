const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu
const EMBEDDED_UUID_RE =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/giu
const LTREE_ID_SEGMENT_RE =
  /[0-9a-f]{8}_[0-9a-f]{4}_[0-9a-f]{4}_[0-9a-f]{4}_[0-9a-f]{12}/gu

function sanitizeString(key: string, value: string) {
  if (UUID_RE.test(value)) return '[uuid]'
  if (key === 'path') return value.replaceAll(LTREE_ID_SEGMENT_RE, '[uuid]')
  if (key === 'id' || key === 'slotName') {
    return value.replaceAll(EMBEDDED_UUID_RE, '[uuid]')
  }
  return value
}

function sanitizeObject(data: object) {
  const result = { ...data } as Record<string, unknown>
  for (const key in result) {
    const value = result[key]
    result[key] =
      typeof value === 'string' ? sanitizeString(key, value) : sanitize(value)
  }
  return result
}

export function sanitize<T>(data: T): T {
  if (Array.isArray(data)) return data.map(sanitize) as T
  if (data && typeof data === 'object') return sanitizeObject(data) as T
  return data
}
