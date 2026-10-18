import { describe, expect, it } from 'vitest'

import { badgeStatus } from './item-status.js'

describe('badgeStatus', () => {
  it.each([
    [{ status: 'published', pendingOperation: 'unpublish' }, 'unpublishing'],
    [{ status: 'draft', pendingOperation: 'publish_content' }, 'publishing'],
    [{ status: 'changed', pendingOperation: 'publish_content' }, 'changed'],
    [{ status: null }, 'draft'],
  ] as const)('%o shows %s', (row, expected) => {
    expect(badgeStatus(row)).toBe(expected)
  })
})
