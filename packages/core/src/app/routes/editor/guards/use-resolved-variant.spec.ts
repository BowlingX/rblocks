import { describe, expect, it } from 'vitest'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { resolveVariantId } from './use-resolved-variant.js'

type VariantSeed = Partial<DocumentVariantData> &
  Pick<DocumentVariantData, 'rowId' | 'orderIndex'>

function makeVariant(seed: VariantSeed): DocumentVariantData {
  return {
    __typename: 'DocumentVariant',
    documentId: '00000000-0000-0000-0000-00000000aaaa',
    displayName: seed.rowId,
    startAt: null,
    endAt: null,
    status: 'draft',
    ...seed,
  } as DocumentVariantData
}

const DOC = '00000000-0000-0000-0000-00000000aaaa'
const a = makeVariant({ rowId: 'a', orderIndex: 'a0' })
const b = makeVariant({ rowId: 'b', orderIndex: 'm0' })
const c = makeVariant({ rowId: 'c', orderIndex: 'z0' })
const variants = [a, b, c]

describe('resolveVariantId', () => {
  it('keeps a valid active variant id', () => {
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: 'b',
        defaultVariantIdFromDb: 'a',
        variants,
        activeVariant: b,
        loading: false,
      }),
    ).toBe('b')
  })

  it('falls back to the db default when the id is missing/stale', () => {
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: 'deleted',
        defaultVariantIdFromDb: 'a',
        variants,
        activeVariant: null,
        loading: false,
      }),
    ).toBe('a')
  })

  it('picks the highest orderIndex when no id and no valid default', () => {
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: null,
        defaultVariantIdFromDb: null,
        variants,
        activeVariant: null,
        loading: false,
      }),
    ).toBe('c')
  })

  it('ignores a default that is itself not in the list', () => {
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: 'deleted',
        defaultVariantIdFromDb: 'also-deleted',
        variants,
        activeVariant: null,
        loading: false,
      }),
    ).toBe('c')
  })

  it('defers an unvalidated explicit id instead of using it as the room name while loading', () => {
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: 'b',
        defaultVariantIdFromDb: 'a',
        variants,
        activeVariant: null,
        loading: true,
      }),
    ).toBeNull()
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: 'b',
        defaultVariantIdFromDb: 'a',
        variants: [],
        activeVariant: null,
        loading: false,
      }),
    ).toBeNull()
  })

  it('passes an explicit id through while loading only when it matches the db default', () => {
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: 'a',
        defaultVariantIdFromDb: 'a',
        variants: [],
        activeVariant: null,
        loading: true,
      }),
    ).toBe('a')
  })

  it('resolves to null without a document id', () => {
    expect(
      resolveVariantId({
        documentId: null,
        variantId: 'b',
        defaultVariantIdFromDb: 'a',
        variants: [],
        activeVariant: null,
        loading: false,
      }),
    ).toBeNull()
  })

  it('falls back to the db default while loading/empty when no id is set', () => {
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: null,
        defaultVariantIdFromDb: 'a',
        variants,
        activeVariant: null,
        loading: true,
      }),
    ).toBe('a')
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: null,
        defaultVariantIdFromDb: 'a',
        variants: [],
        activeVariant: null,
        loading: false,
      }),
    ).toBe('a')
  })
})
