const FILESYSTEM_KEYS = new Set([
  'SourceFile',
  'Directory',
  'FileName',
  'FilePermissions',
  'FileModifyDate',
  'FileAccessDate',
  'FileInodeChangeDate',
  'errors',
  'warnings',
])

const GPS_KEY_RE = /gps/iu

function sanitizeValue(value: unknown): unknown {
  if (
    value == null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value
  }
  if (Array.isArray(value)) return value.map((entry) => sanitizeValue(entry))
  if (typeof value === 'object') {
    const candidate = value as { toISOString?: () => string }
    if (typeof candidate.toISOString === 'function') {
      try {
        return candidate.toISOString()
      } catch {
        return String(value)
      }
    }
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, sanitizeValue(entry)]),
    )
  }
  return undefined
}

// Dropped filesystem tags (FileModifyDate etc.) describe exiftool's temp
// file, not the asset; GPS tags are redacted for privacy.
export function sanitizeExifTags(
  tags: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(tags)
      .filter(([key]) => !FILESYSTEM_KEYS.has(key) && !GPS_KEY_RE.test(key))
      .map(([key, value]) => [key, sanitizeValue(value)])
      .filter(([, value]) => value !== undefined),
  )
}
