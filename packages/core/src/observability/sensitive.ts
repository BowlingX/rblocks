const SENSITIVE =
  /password|passwd|secret|token|authorization|cookie|credential|api[-_]?key|private[-_]?key/iu
const REDACTED = '[Redacted]'
const MAX_DEPTH = 8

export const isSensitiveKey = (key: string) => SENSITIVE.test(key)

const isFieldRecord = (value: object): value is Record<string, unknown> =>
  Object.getPrototypeOf(value) === null || value.constructor === Object

/** Masks values under sensitive keys in arrays and Object-based records; returns the input itself when nothing matched. */
export function redactSensitive<T>(value: T, depth = 0): T {
  if (depth > MAX_DEPTH || !value || typeof value !== 'object') return value
  if (Array.isArray(value)) return redactItems(value, depth) as T
  return isFieldRecord(value) ? (redactFields(value, depth) as T) : value
}

function redactItems(items: unknown[], depth: number) {
  let copy: unknown[] | undefined
  items.forEach((item, index) => {
    const next = redactSensitive(item, depth + 1)
    if (next !== item) (copy ??= [...items])[index] = next
  })
  return copy ?? items
}

function redactFields(fields: Record<string, unknown>, depth: number) {
  let copy: Record<string, unknown> | undefined
  for (const [key, item] of Object.entries(fields)) {
    const next = isSensitiveKey(key)
      ? REDACTED
      : redactSensitive(item, depth + 1)
    if (next !== item) (copy ??= { ...fields })[key] = next
  }
  return copy ?? fields
}
