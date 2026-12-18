import { describe, expect, it } from 'vitest'

import type { DocumentVariantFragment } from '#gql/graphql.js'

import { resolveVariantAt } from './resolve-active-variant.js'

function variant(
  overrides: Partial<DocumentVariantFragment> & { rowId: string },
): DocumentVariantFragment {
  return {
    __typename: 'DocumentVariant',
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

describe('resolveVariantAt', () => {
  it('ignores drafts and picks the highest order index', () => {
    const winner = resolveVariantAt(
      [
        variant({ rowId: 'a', orderIndex: 'a0' }),
        variant({ rowId: 'b', orderIndex: 'b0', status: 'changed' }),
        variant({ rowId: 'c', orderIndex: 'c0', status: 'draft' }),
      ],
      { at: AT },
    )
    expect(winner?.rowId).toBe('b')
  })

  it('excludes variants outside their schedule window', () => {
    const winner = resolveVariantAt(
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
      { at: AT },
    )
    expect(winner?.rowId).toBe('baseline')
  })

  it('breaks order ties by the latest start, nulls last', () => {
    const winner = resolveVariantAt(
      [
        variant({ rowId: 'open-ended', orderIndex: 'a0' }),
        variant({
          rowId: 'started',
          orderIndex: 'a0',
          startAt: '2031-12-01T00:00:00.000Z',
        }),
      ],
      { at: AT },
    )
    expect(winner?.rowId).toBe('started')
  })

  it('returns null when nothing serves', () => {
    expect(
      resolveVariantAt([variant({ rowId: 'a', status: 'draft' })], { at: AT }),
    ).toBeNull()
  })
})

describe('resolveVariantAt for drafts', () => {
  it('picks among every variant for drafts, without a baseline fallback', () => {
    const variants = [
      variant({
        rowId: 'baseline',
        status: 'draft',
        endAt: '2031-12-01T00:00:00.000Z',
      }),
      variant({
        rowId: 'takeover',
        orderIndex: 'b0',
        status: 'draft',
        startAt: '2031-12-10T00:00:00.000Z',
      }),
    ]
    expect(resolveVariantAt(variants, { at: AT, drafts: true })?.rowId).toBe(
      'takeover',
    )
    expect(
      resolveVariantAt(variants, {
        at: new Date('2031-12-05T00:00:00.000Z'),
        drafts: true,
      }),
    ).toBeNull()
  })
})
