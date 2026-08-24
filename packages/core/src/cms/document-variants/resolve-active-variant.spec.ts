import { describe, expect, it } from 'vitest'

import type { DocumentVariantFragment } from '#gql/graphql.js'

import {
  resolveActiveVariantAt,
  resolveDefaultVariantAt,
} from './resolve-active-variant.js'

function variant(
  overrides: Partial<DocumentVariantFragment> & { rowId: string },
): DocumentVariantFragment {
  return {
    documentId: 'doc',
    displayName: overrides.rowId,
    startAt: null,
    endAt: null,
    orderIndex: 'a0',
    status: 'published',
    ...overrides,
  }
}

const AT = new Date('2031-12-15T12:00:00.000Z')

describe('resolveActiveVariantAt', () => {
  it('ignores drafts and picks the highest order index', () => {
    const winner = resolveActiveVariantAt(
      [
        variant({ rowId: 'a', orderIndex: 'a0' }),
        variant({ rowId: 'b', orderIndex: 'b0', status: 'changed' }),
        variant({ rowId: 'c', orderIndex: 'c0', status: 'draft' }),
      ],
      AT,
    )
    expect(winner?.rowId).toBe('b')
  })

  it('excludes variants outside their schedule window', () => {
    const winner = resolveActiveVariantAt(
      [
        variant({ rowId: 'baseline', orderIndex: 'a0' }),
        variant({
          rowId: 'later',
          orderIndex: 'b0',
          startAt: '2032-01-01T00:00:00.000Z',
        }),
        variant({
          rowId: 'ended',
          orderIndex: 'b1',
          endAt: '2031-12-15T12:00:00.000Z',
        }),
      ],
      AT,
    )
    expect(winner?.rowId).toBe('baseline')
  })

  it('breaks order ties by the latest start, nulls last', () => {
    const winner = resolveActiveVariantAt(
      [
        variant({ rowId: 'open-ended', orderIndex: 'a0' }),
        variant({
          rowId: 'started',
          orderIndex: 'a0',
          startAt: '2031-12-01T00:00:00.000Z',
        }),
      ],
      AT,
    )
    expect(winner?.rowId).toBe('started')
  })

  it('returns null when nothing serves', () => {
    expect(
      resolveActiveVariantAt([variant({ rowId: 'a', status: 'draft' })], AT),
    ).toBeNull()
  })
})

describe('resolveDefaultVariantAt', () => {
  it('falls back to the baseline when nothing is published', () => {
    const winner = resolveDefaultVariantAt(
      [
        variant({ rowId: 'later', orderIndex: 'b0', status: 'draft' }),
        variant({ rowId: 'baseline', orderIndex: 'a0', status: 'draft' }),
      ],
      AT,
    )
    expect(winner?.rowId).toBe('baseline')
  })

  it('prefers the active variant over the baseline', () => {
    const winner = resolveDefaultVariantAt(
      [
        variant({ rowId: 'baseline', orderIndex: 'a0', status: 'draft' }),
        variant({ rowId: 'takeover', orderIndex: 'b0' }),
      ],
      AT,
    )
    expect(winner?.rowId).toBe('takeover')
  })
})
