import { format, parse, parseISO } from 'date-fns'

const DATETIME_LOCAL_FORMAT = "yyyy-MM-dd'T'HH:mm"
const DATE_INPUT_FORMAT = 'yyyy-MM-dd'

let systemTimeZone: string | undefined

export function getSystemTimeZone() {
  systemTimeZone ??= Intl.DateTimeFormat().resolvedOptions().timeZone
  return systemTimeZone
}

/**
 * Parse a `<input type="datetime-local">` value as the user's *local* time,
 * null when empty or unparseable. date-fns's `parse` is always local, unlike
 * `new Date(str)`, which has varied across runtimes.
 */
export function parseDateTimeLocal(raw: string) {
  if (!raw) return null
  const d = parse(raw, DATETIME_LOCAL_FORMAT, new Date())
  return Number.isNaN(d.getTime()) ? null : d
}

/** Parse a `<input type="date">` value as local midnight, null when empty or unparseable. */
export function parseDateInput(raw: string) {
  if (!raw) return null
  const d = parse(raw, DATE_INPUT_FORMAT, new Date())
  return Number.isNaN(d.getTime()) ? null : d
}

/**
 * Format an ISO 8601 UTC string (as returned by GraphQL `Datetime` scalar)
 * for display in the user's browser timezone + locale.
 */
export function formatScheduledAt(iso: string | null | undefined) {
  if (!iso) return ''
  return format(parseISO(iso), 'PPpp')
}

export function safeParseISO(iso: string | null | undefined) {
  if (!iso) return null
  const d = parseISO(iso)
  return Number.isNaN(d.getTime()) ? null : d
}

/** Shared datetime display options for `intl.formatDate`/`formatDateTimeRange`. */
export const DATETIME_DISPLAY_FORMAT = {
  dateStyle: 'medium',
  timeStyle: 'short',
} as const

/** Compact date for grid cells, e.g. 9/15/26; pair with a full-format title. */
export const DATE_COMPACT_FORMAT = { dateStyle: 'short' } as const

/** Compact datetime for grid cells, e.g. 9/15/26, 12:48 PM; pair with a full-format title. */
export const DATETIME_COMPACT_FORMAT = {
  dateStyle: 'short',
  timeStyle: 'short',
} as const

/** ISO 8601 → `<input type="datetime-local">` value (local time). */
export function isoToDateTimeLocalInput(iso: string | null | undefined) {
  const d = safeParseISO(iso)
  return d ? format(d, DATETIME_LOCAL_FORMAT) : ''
}

/** ISO 8601 → `<input type="date">` value. */
export function isoToDateInput(iso: string | null | undefined) {
  const d = safeParseISO(iso)
  return d ? format(d, DATE_INPUT_FORMAT) : ''
}

/** `<input type="datetime-local">` value → ISO 8601 UTC (or null when blank). */
export function dateTimeLocalInputToIso(raw: string) {
  const d = parseDateTimeLocal(raw)
  return d ? d.toISOString() : null
}
