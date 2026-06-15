import { describe, expect, test } from 'vitest'

import { formatScheduledAt, parseDateTimeLocal } from './format-datetime.js'

describe('parseDateTimeLocal', () => {
  test('parses a datetime-local string as local time', () => {
    const d = parseDateTimeLocal('2026-06-15T14:30')
    expect(d).not.toBeNull()
    expect(d!.getFullYear()).toBe(2026)
    expect(d!.getMonth()).toBe(5) // June, 0-indexed
    expect(d!.getDate()).toBe(15)
    expect(d!.getHours()).toBe(14)
    expect(d!.getMinutes()).toBe(30)
  })

  test('returns null for empty input', () => {
    expect(parseDateTimeLocal('')).toBeNull()
  })

  test('returns null for malformed input', () => {
    expect(parseDateTimeLocal('not a date')).toBeNull()
  })
})

describe('formatScheduledAt', () => {
  test('returns empty string for nullish input', () => {
    expect(formatScheduledAt(null)).toBe('')
    expect(formatScheduledAt('')).toBe('')
  })

  test('formats an ISO UTC string into a human-readable string', () => {
    const formatted = formatScheduledAt('2026-06-15T12:00:00.000Z')
    // Format depends on locale + timezone; just check non-empty
    expect(formatted.length).toBeGreaterThan(0)
  })
})
